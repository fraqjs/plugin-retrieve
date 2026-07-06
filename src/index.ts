import { definePlugin, type milky, msg, param, seg } from '@fraqjs/fraq';

export const RetrievePlugin = definePlugin({
  name: 'retrieve',
  apply(ctx) {
    function buildSegmentBlocks(
      message: milky.IncomingMessage | milky.IncomingForwardedMessage,
      target: milky.OutgoingForwardedMessage_ZodInput[],
    ): void {
      let senderName: string;
      if ('sender_name' in message) {
        senderName = message.sender_name;
      } else {
        switch (message.message_scene) {
          case 'group':
            senderName = message.group_member.card || message.group_member.nickname;
            break;
          case 'friend':
            senderName =
              message.sender_id === message.friend.user_id ? message.friend.remark || message.friend.nickname : 'Me';
            break;
          default:
            senderName = 'Unknown';
        }
      }
      message.segments.forEach((s) => {
        target.push({
          user_id: 'sender_id' in message ? message.sender_id : 1094950020,
          sender_name: senderName,
          segments: msg`
type: ${s.type}
-----
${Object.entries(s.data)
  .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
  .join('\n')}
          `,
        });
      });
    }

    async function buildRetrieveResult(selfId: number, message: milky.IncomingMessage) {
      const blocks: milky.OutgoingForwardedMessage_ZodInput[] = [];
      buildSegmentBlocks(message, blocks);

      if (message.segments.length === 1 && message.segments[0].type === 'forward') {
        try {
          const { messages } = await ctx.client.get_forwarded_messages({
            forward_id: message.segments[0].data.forward_id,
          });
          messages.forEach((m) => {
            const innerBlocks: milky.OutgoingForwardedMessage_ZodInput[] = [];
            buildSegmentBlocks(m, innerBlocks);
            blocks.push({
              user_id: 1094950020,
              sender_name: m.sender_name,
              segments: [seg.forward(innerBlocks)],
            });
          });
        } catch (error) {
          ctx.logger.error('Failed to retrieve forwarded messages:', error);
        }
      }

      if ('friend' in message) {
        blocks.push({
          user_id: message.friend.user_id,
          sender_name: message.friend.remark || message.friend.nickname,
          segments: msg`Friend Info:\n${Object.entries(message.friend)
            .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
            .join('\n')}`,
        });
      }

      if ('group_member' in message) {
        blocks.push({
          user_id: message.group_member.user_id,
          sender_name: message.group_member.card || message.group_member.nickname,
          segments: msg`Group Member Info:\n${Object.entries(message.group_member)
            .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
            .join('\n')}`,
        });
      }

      if ('group' in message && message.group) {
        blocks.push({
          user_id: 1094950020,
          sender_name: message.group.group_name,
          segments: msg`Group Info:\n${Object.entries(message.group)
            .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
            .join('\n')}`,
        });
      }

      blocks.push({
        user_id: selfId,
        sender_name: 'Bot',
        segments: msg`Raw: ${JSON.stringify(message, null, 2)}`,
      });

      return [
        seg.forward(blocks, {
          title: 'Retrieved Message',
          preview: [`共 ${message.segments.length} 个消息段`, `消息序列号: ${message.message_seq}`],
        }),
      ];
    }

    ctx.router
      .rawPattern()
      .arg('reference', param.segment('reply'))
      .arg('literal', param.literal('retrieve'))
      .execute(async (session, { reference }) => {
        switch (session.raw.message_scene) {
          case 'group': {
            const { message } = await ctx.client.get_message({
              message_scene: 'group',
              peer_id: session.raw.peer_id,
              message_seq: reference.data.message_seq,
            });
            if (message.message_scene !== 'group') {
              return;
            }
            await session.reply(await buildRetrieveResult(session.selfId, message));
            break;
          }

          case 'friend': {
            const { message } = await ctx.client.get_message({
              message_scene: 'friend',
              peer_id: session.raw.peer_id,
              message_seq: reference.data.message_seq,
            });
            if (message.message_scene !== 'friend') {
              return;
            }
            await session.reply(await buildRetrieveResult(session.selfId, message));
            break;
          }
        }
      });
  },
});

export default RetrievePlugin; // Also export the plugin as default
