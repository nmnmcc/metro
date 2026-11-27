# Metro UI

依据 [METRO.md](docs/METRO.md) 构建的 React 19 组件库。UI SDK 提供复杂控件的状态、键盘交互和 ARIA 行为，浏览器原生元素负责链接、按钮、输入和文件选择。动效使用 UI SDK 的生命周期、CSS 过渡及浏览器原生动画。

## 在本地查看

```sh
pnpm install
pnpm dev
```

在仓库根目录运行 `pnpm dev` 会同时启动以下应用。在任一应用目录运行同一命令，只启动当前应用。

| 应用 | 默认地址 | 功能 |
| --- | --- | --- |
| [Todo](apps/todo) | `http://localhost:5173` | 新增、编辑和筛选任务，用上下文菜单处理单项，在底部应用栏清理已完成的任务，支持撤销。 |
| [Notes](apps/notes) | `http://localhost:5174` | 搜索和编辑自动保存的纯文本笔记，通过应用栏置顶或下载。窄屏在列表与编辑器之间切换。 |
| [Field Notes](apps/blog) | `http://localhost:5175` | 阅读静态生成的城市观察文章，使用目录、主题筛选和全文搜索建议。 |
| [Commons](apps/forum) | `http://localhost:5176` | 从可横向浏览的社区 Hub 进入讨论，筛选、发帖、投票和评论，恢复未提交的草稿。 |

Todo、Notes 和 Commons 将用户内容保存在当前浏览器中。Field Notes 的文章维护在 `apps/blog/src/posts.ts`。用 `pnpm storybook` 查看组件和交互示例，默认地址为 `http://localhost:6006`。

```sh
pnpm check
pnpm build
pnpm build:apps
pnpm --filter @nmnmcc/metro-todo exec playwright install chromium webkit
pnpm test
pnpm test:e2e
```

`build` 生成组件库的 ESM、类型声明和 CSS。`build:apps` 将应用和 Storybook 输出到各自的 `dist/` 目录。

TypeScript 检查在 `strict` 上启用精确可选属性、索引读取检查、隐式返回检查和独立声明校验，并检查依赖的声明文件。

## 在 React 中使用

```tsx
import { Button, Checkbox, MetroProvider, Page } from "metro-ui";
import "metro-ui/styles.css";

export function ImportPage() {
  return (
    <MetroProvider>
      <Page title="Import photos">
        <form action="/import" method="post" encType="multipart/form-data">
          <label htmlFor="photos">Photos</label>
          <input id="photos" name="photos" type="file" accept="image/*" multiple />
          <Checkbox name="keep-date" label="Keep the original dates" defaultChecked />
          <Button type="submit" variant="primary">Import</Button>
        </form>
      </Page>
    </MetroProvider>
  );
}
```

使用 `MetroProvider` 设置书写方向及主题变量。根 Provider 默认跟随系统的亮色或暗色偏好，嵌套 Provider 默认继承当前主题。桌面和手机都支持用 `theme="light"` 或 `theme="dark"` 指定主题，也可以用 `theme="system"` 跟随系统。根文档应由应用设置 `lang` 和 `dir`。把打开遮罩层所需的应用状态放在能跨组件重渲染存活的位置。为按钮、链接、选项、状态文案和图像说明提供当地语言；使用 `Intl` 格式化数据。更改主题色时以实际背景逐状态重新测量对比度。

| 任务 | 导出 |
| --- | --- |
| 页面、对齐、文字和链接 | `MetroProvider`, `Page`, `Text`, `Button`, `IconButton`, `Link`, `ContentTile`, `Icon` |
| 输入、选择和切换 | `Checkbox`, `RadioGroup`, `Switch`, `Slider`, `Select`, `TextField`, `Tabs` |
| 页面内和上下文命令 | `AppBar`, `CommandMenu`, `ContextMenu`, `Flyout`, `Tooltip`, `MessageDialog` |
| 等待、反馈和通知 | `Notice`, `Progress`, `useTask`, `publishHostNotice`, `watchNoticeExpiry`, `browserNotificationAdapter` |
| 集合、浏览和导航 | `PanRegion`, `HubSection`, `SemanticZoom`, `SortableList`, `useCrossSlide`, `animateCollectionChange`, `moveItem`, `useMetroHistory` |
| 宿主集成 | `browserHost`, `useHostStart`, `useResume`, `resolveLaunchTile` |

### 集合与状态

- 宽屏的 Hub 组合 `Page axis="responsive"`、`PanRegion` 和 `HubSection`。每个内容项用稳定的 `data-metro-anchor` 标记；每个需要恢复焦点的动作使用稳定的 `data-metro-focus` 或 `id`。
- `useMetroHistory` 以实际浏览器历史驱动导航。把它返回的 `link(route)` 交给链接，保留在新标签页打开等标准行为。用 `entryKey` 为每条历史记录保存应用自己的表单、筛选、排序和媒体数据。
- `SemanticZoom` 接受同一个集合的分组，每个项目视图组都将对应组 ID 写入 `data-metro-anchor`。选择总览中的组会恢复对应位置和有效焦点。分组粒度应使总览在目标布局中能在三屏内读完。
- 单轴且支持选择的集合可把 `useCrossSlide` 的 `handlers` 和 `touchAction` 应用于内容项，同时提供单独的可见选择控件。启用前按支持设备的 PPI、绘制比例和实际手势表现校准阈值。双轴内容保留两个轴的平移。
- 用 `data-metro-motion-item` 标记列表中需要动画的节点，在增删或排序事件中调用 `animateCollectionChange`。 `SortableList` 内置直接拖动、放置位置预览、取消回位和可见的键盘移动命令。

### 命令与反馈

- 把主任务留在画布。 `AppBar` 默认关闭，`selection` 固定在起始侧，`create` 位于末端并带加号。建议整栏含关闭最多十项。窄屏支持换行及内部滚动。持久栏可启用 `reserveSpace` 给末行留出实际栏高。
- `ContextMenu` 最多五个命令，并保留可编辑文本的宿主菜单。 `CommandMenu` 用于普通的分组命令。图标按钮通过 `Tooltip` 给指针和键盘提示，复用同一触发器时传入 `triggerId`。
- `MessageDialog` 默认将初始焦点放在关闭或取消键上。会移除触发器的操作应提供有效的 `finalFocusEl`。在 `Flyout` 中用其关闭回调完成一次性命令，让需要继续编辑的开关留在浮层内。
- 用 `TextField` 的 `hint` 与 `error` 反馈局部验证问题。用 `Notice` 呈现可恢复的页面问题。容器可以保持挂载并切换 `open`，完成进出动画。 `useTask` 接受支持 `AbortSignal` 的操作，默认延迟 500ms 显示进度。应用在等待附近显示任务名称，并在完成、取消和失败时显示对应结果。

### 宿主功能

优先使用宿主的导航、文件选择、分享、打印和系统设置。浏览器支持 Web Share 时 `browserHost` 会提供它。`useHostStart` 适配支持启动画面的宿主，`useResume` 在页面返回前台或从 bfcache 恢复时通知应用刷新。将静态方形入口传给 `resolveLaunchTile` 作为动态图块过期、失效、关闭或隐藏隐私内容时的回退。

使用宿主通知时由应用决定哪些事件需要及时通知。以时间窗口和事件类型为基础设置 `group`，同组通知使用同一个键替换。应用应在更新同组通知前停止上一次过期监听，并由宿主的通知点击入口打开 `href`。浏览器适配器使用应用已安装的 Service Worker，支持按组撤销通知。宿主休眠期间的到期处理由应用的后台运行能力决定。

[规范对应、约束和验证记录](docs/CONFORMANCE.md) · [UI SDK 文档](https://ui-sdk.dev/docs)
