# METRO 规范对应与验证

组件库提供 React 和 Web 平台实现。示例以可操作的照片库展示规范中的布局与状态。应用接入时由使用方决定内容归属、应用数据、宿主能力、翻译与主题。

| METRO.md | 对应实现 | 验证 |
| --- | --- | --- |
| §1 设计原则 | 平面方角和内容优先。UI SDK 与原生控件保留原生 DOM 语义，并将手势、选择和导航分开。 | 查看宽屏和 320px 页面，检查照片、命令层级及主要操作。 |
| §2 画布和网格 | 20px 主网格、5px 小网格，标题与内容起点为 120px，标题基线 y=100，内容起点 y=140。默认宽屏底部留白 60px。 | 在 1366×768 实测三个组起点 x=120/740/1150，内容 y=140–708，键盘 End 可抵达最后内容。 |
| §3 字体、颜色、图片 | 56/68、26/34、18/26、16/24、14/20 字号和行高。Segoe UI Light 优先，启用 ss20，使用中文和系统字体回退。图块文字有实色底。 | 在 Hub 和控件页运行 axe WCAG A/AA 检查，切换中英文和阿拉伯语，并检查强制配色。 |
| §4 内容和导航 | Hub → Section → Detail，普通链接、有效 Back、落地页父级入口、历史位置与焦点、每条浏览记录自己的筛选与排序、同一集合总览。 | 检查按钮和浏览器 Back，验证实际焦点、滚动位置、筛选、排序和重载后的恢复。 |
| §5 命令 | 画布主任务、顶部导航栏、底部选择栏、上下文菜单、锚定浮层和模态消息。命令按方向固定，浮层可用 Escape 和外部操作关闭。 | 检查选择栏、错误对话框、触发点、关闭回焦和启用语言切换后的逻辑方向。 |
| §6 控件和反馈 | UI SDK 提供复选框、滑块和搜索建议的行为。单选组、开关、选择列表、标签页和进度采用对应的 Metro 交互。应用内字段错误、页面反馈和阻塞消息。 | 键盘、混合状态、禁用状态、可修正错误、等待延迟、进度清除和重试测试。 |
| §7 输入和直接操控 | 默认触控目标 48×48 CSS px，目标间隔 10px，实际可点区域与图标分开。可见选择与移动控件、原生平移、Cross-slide、拖放预览和移动播报。 | Chromium 的键盘、鼠标和触控模拟。探针验证 Cross-slide 松手后才提交、普通轻点继续打开内容。 |
| §8 连续性 | 页面和区域切换、集合移动、选择浮层、警告栏和应用栏的进入与离开。减少动态效果时关闭移动和循环效果。 | 检查焦点、快速切换所得状态以及浏览器的 reduced-motion 设置。 |
| §9 视图、启动和系统 | 见下表。浏览器示例使用原生历史、文件选择、可用的 Web Share 和打印。可选宿主提供启动、动态图块和系统通知边界。 | 检查 1366×768、1024×768、320px 宽、文本缩放和重新加载。原生宿主集成见下方限制。 |
| §10 无障碍和语言 | 语义 HTML 与 UI SDK 的无障碍语义、关闭回焦、焦点边框、可读全名、英文/繁体中文/阿拉伯语、RTL 宽度与方向。 | 浏览器键盘与 axe，验证切换方向和强制配色，增大字号后复测。 |
| §11 参考布局 | 横向照片 Hub，窄屏按顺序向下展示。选择后展示起始侧选择操作及末端新增命令。 | 对照几何断言、桌面与窄屏截图及选择状态测试。 |

## 尺寸与布局

| 浏览器宽度 | 起始边距 | 标题基线、字号与内容起点 | 变化 |
| --- | --- | --- | --- |
| ≥ 80em | 120px | 100px、56/68、140px | Hub 横向平移。独立组间距 80px，Recent 两列各 250px、间距 40px，Albums 两列各 160px、间距 10px。 |
| 48em 到 79.99em | 60px | 90px、48/60、至少 120px | Hub 改为纵向，组内在宽度允许时保留两列。 |
| < 48em | 20px | 64px、38/48、至少 88px | 顶栏命令移至标题下。低于 36em 时照片组回到一列，Back 与标题同一行并留出整块触控区。 |

以上数值以 100% 字号为准。布局以 rem 跟随宿主缩放一次，标题换行、顶栏换行及系统键盘可以增加内容偏移。有效触控区和目标间隔的 CSS 公共值是 48 和 10。浏览器无法可靠获取硬件 PPI，交付未将 CSS px 视为物理毫米测量结果。

右滑和左滑的示例只在竖向滚动的 Section 集合上切换选择。默认门槛 10.2 CSS px，对应 96 CSS px/in 时约 2.7 mm。Cross-slide 识别约 90° 的横向选择区域，为主轴滚动保留手势。照片详情的光学缩放提供两个按钮，放大后保留双轴浏览和平移。

## 动画记录

| 效果 | 触发与方向 | 连续操作 | 减少动态效果 |
| --- | --- | --- | --- |
| 页面进入 | 导航时内容从阅读方向的末端移向原位，RTL 镜像。 | 新页面替换当前内容并重新定位焦点。 | 即时切换。 |
| 标签页与 Semantic Zoom | 旧区域淡出，新区域淡入。 | 当前区域可交互，正在离场的区域为 inert。 | 即时切换。 |
| 集合增删与重排 | 修改后新项淡入、移除项原位淡出，保留项移动到新位置。 | 从可见位置重新取样并以当前顺序为准。离场图层无焦点与点击区域。 | 即时更新。 |
| 对话框、菜单、浮层、提示 | 在定位点附近小幅过渡和淡入淡出，遮罩淡化。 | 支持打断过渡，关闭即清除交互。 | 即时开合。 |
| 应用栏与警告栏 | 顶栏和警告栏从上缘进入，底栏从下缘进入，关闭沿原边退出。 | 使用同一元素，方向随开关状态切换。 | 即时开合。 |
| 拖放 | 实时跟随指针，标出插入点，邻近行移开。失败或取消时归位。 | 指针捕获限制为一次拖动，到达有效点后才提交。 | 保留直接跟随，其余即时变更。 |
| 进度 | 可测量时填充进度条，未知且阻塞时使用环形指示。 | 上一尝试的更新不会覆盖当前尝试。 | 保留状态文字和静态指示。 |

## 宿主与实机范围

浏览器未授权自动发送通知。启动画面、动态启动磁贴、后台通知权限、点击通知的系统路由和宿主专有的边缘手势由接入时可用的宿主 API 支持。示例依赖浏览器的默认捏合缩放、剪贴板菜单和系统快捷键，并将应用级边缘手势留作显式选择。

触控、强制配色、文本缩放与 RTL 在浏览器测试中覆盖。实机上的物理毫米、系统软键盘、屏幕阅读器、以及系统级功能仍需在目标平台验收。

## 示例图像

[landscapes.jpg](demo/assets/landscapes.jpg) 由内置 ImageGen 生成，打包为 JPEG。应用从同一张 3×2 照片拼版截取六张风景。

> Create one production travel-photography contact sheet with exactly three columns and two rows, six equally sized rectangular photographs. All six cells meet edge-to-edge on an exact regular grid without borders, spacing, typography or logos. Top left: rough Pacific coast and foamy blue waves below a grassy cliff. Top middle: golden open meadow with a dark evergreen edge and mountain air. Top right: mauve evening over a still alpine lake with deep blue mountain silhouettes. Bottom left: bright blue summer water in a mountain valley, foreground rock and pines. Bottom middle: snow-covered mountain forest and a crisp powder blue sky. Bottom right: a river bank and golden-orange fall trees in a mountain town with distant peaks. Each cell has a distinct coherent composition with the main subject at its center, balanced natural editorial color and realistic fine detail. A 3:2 landscape sheet for individually displaying cell crops in a photo library demo.
