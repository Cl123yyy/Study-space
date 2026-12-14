# Study Space 云端共享版（Baby Sky Blue）

## 这份 ZIP 包含
- `public/`：原本 Study Space 网页及图标
- `worker.js`：Email 注册、登入、共享空间、邀请码和资料同步 API
- `schema.sql`：D1 数据库资料表
- `wrangler.toml`：Cloudflare 部署设定

## 重要说明
这份项目以你现有的 D1 数据库 `yixin` 为目标。部署前需要把 `wrangler.toml` 里的 `database_id` 替换成 Cloudflare 页面显示的完整 Database ID。
请先备份 D1 数据库。不要把密码、API Token 或 Cloudflare 登录资料发给别人。

## 首次设置
1. 在 Cloudflare D1 打开现有数据库 `yixin`。
2. 进入 Console，执行 `schema.sql` 全部内容（如果表已存在，CREATE IF NOT EXISTS 不会重复创建）。
3. 将本项目下载到电脑并解压；Cloudflare Dashboard 的 Worker 在线编辑器不适合完整上传这个项目。
4. 安装 Node.js，再运行：
   `npm install -g wrangler`
   `npx wrangler login`
5. `wrangler.toml` 已经填入你提供的 yixin Database ID，无需再修改。
6. 在项目根目录运行：
   `npx wrangler deploy`

## 使用
部署后打开 Worker 给出的网址。第一个 Email 注册后选择建立共享空间；其他成员注册后输入邀请码加入。
同一空间中的成员共享活动、作业和比赛/考试倒数。

## 当前版本的限制
- 本版用 12 秒轮询同步，不是即时 WebSocket。
- 多人同时编辑同一份资料时，较晚保存的数据可能覆盖较早保存的数据（last-write-wins）。
- 邀请码有效 7 天，最多使用 20 次。
- 尚未加入 Email 验证、忘记密码流程及细粒度成员权限。
- 这只是可部署项目包；尚未连接你的 Cloudflare 账号或在线部署，需完成上述设置后才能真正跨设备同步。
