# fraq-plugin-retrieve

获取消息的 Milky 消息段形式

## 安装与配置

将插件添加至 `dependencies`，然后在创建 `Context` 时引入并配置插件：

```typescript
import RetrievePlugin from "fraq-plugin-retrieve";

ctx.install(RetrievePlugin);
```

## Usage

引用一条消息，然后发送 `retrieve` 指令即可获取该消息的 Milky 消息段形式：

```
[引用消息] retrieve
```

如果该消息是合并转发消息，则会一并获取该合并转发消息的所有内层消息，但不会递归获取内层消息的内层消息。
