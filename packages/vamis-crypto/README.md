# @maxid-open/vamis-crypto

纯函数密码算法积木包（私有工作区包，不单独对外发布）：为宿主在 JS/TS 侧做通用编码、摘要、认证码与对称/非对称加解密提供可组合的原子函数。

**分层红线（包边界测试锁定）**：
- **零 Vue、零 `@maxid-open/vamis-core` 等 workspace 依赖**；不进入 `vamis-core` 的 `dependencies` 与根入口导出。
- 运行时 `dependencies` 白名单**只有 `sm-crypto`**（算法底层封装），其余 `devDependencies` 仅为 `typescript` 与 `vitest`。
- 函数参数**只有密码学参数与文本/编码**（没有任何 URL、字段名或业务参数）；函数内部**不发 HTTP 请求、不读写 DOM/storage、不缓存公钥或密钥**，同样的输入参数只做纯计算。

## 当前已导出的能力（按切片真实进度）

| 导出 | 签名与默认值 | 状态 |
|---|---|---|
| `sm3Digest` | `(input: string, options?: { encoding?: 'hex' 或 'base64', inputEncoding?: 'utf8' 或 'hex' }) => string`；默认 UTF-8 输入、小写 `hex` 输出 | **已落地**（GM/T 0004 向量 + Node OpenSSL `sm3` 对拍） |
| `sm3Hmac` | `(key: string, input: string, options?: { keyEncoding?: 'utf8' 或 'hex', inputEncoding?: 'utf8' 或 'hex', encoding?: 'hex' 或 'base64' }) => string`；默认密钥 UTF-8、输入 UTF-8、输出 `hex` | **已落地**（标准向量 + 块边界/超长密钥与 OpenSSL HMAC-SM3 对拍） |
| `sm4Encrypt` | `(plainText: string, key: string, options?: Sm4Options) => string` | **已落地**（GM/T 0002 ECB/CBC 向量 + OpenSSL 对拍） |
| `sm4Decrypt` | `(cipherText: string, key: string, options?: Sm4Options) => string` | **已落地**（返回 UTF-8 明文字符串，跨实现往返验证） |
| `generateRandomHex` | `(byteLength = 16) => string`（默认 16 字节 = 32 个小写 hex 字符） | **已落地**（Web Crypto `getRandomValues`，不用 `Math.random`） |
| `generateSm4Key` | `(byteLength = 16) => string`（默认 16 字节 = 32 hex 字符，可直接作 `keyEncoding: 'hex'` 的 SM4 密钥） | **已落地** |
| `sm2Encrypt` | `(plainText: string, publicKey: string, options?: Sm2Options) => string` | **已落地**（SM2 纯函数加密，随机密文往返、跨模式互解失败与模拟 Java 对端参数测试全过） |
| `sm2Decrypt` | `(cipherText: string, privateKey: string, options?: Sm2Options) => string` | **已落地**（C3 完整性/模式/密钥不符显式抛错；主要用于对拍验证与受控服务端 Node 环境） |
| 编码工具 | `utf8ToBytes` / `bytesToUtf8` / `hexToBytes` / `bytesToHex` / `base64ToBytes` / `bytesToBase64` | **已落地**（纯 RFC 4648 / 严格 hex，无 Node `Buffer` 依赖） |

### `Sm4Options` 约定（务必按此传参）

- `mode?: 'cbc' 或 'ecb'`：**默认 `'cbc'`**。`cbc` 模式**必须显式传入非空 `iv`**，未传或长度非 16 字节直接抛错（绝不静默使用全零 IV）。
- `keyEncoding?: 'utf8' 或 'hex'`：默认 `'hex'`；解码后密钥**必须恰好 16 字节**。
- `ivEncoding?: 'utf8' 或 'hex'`：默认 `'hex'`；`cbc` 下解码后 IV **必须恰好 16 字节**。
- `padding?: 'pkcs7' 或 'none'`：默认 `'pkcs7'`；`'none'` 仅用于块对齐场景（如标准向量对拍），非 16 字节倍数输入直接报错。
- `outputEncoding?: 'hex' 或 'base64'`：**指密文编码**——在 `sm4Encrypt` 是输出密文的编码（默认 `'hex'`），在 `sm4Decrypt` 是传入 `cipherText` 的编码（默认 `'hex'`），因此两侧用同一 `outputEncoding` 即可往返。
- `inputEncoding?: 'utf8' 或 'hex'`：仅用于 `sm4Encrypt` 的 `plainText` 输入（默认 `'utf8'`）。`sm4Decrypt` 返回 UTF-8 明文字符串，密文非正整数个 16 字节分组时直接报错。

### `Sm2Options` 约定（跨 Java 后端对拍必读）

- `cipherMode?: 'C1C3C2' 或 'C1C2C3'`：**默认 `'C1C3C2'`**（对应 Hutool 新版 SM2 默认与 `sm-crypto` 内部 `mode=1`）；老版本 BouncyCastle / 部分 Java 工具默认是 `'C1C2C3'`（`sm-crypto` 内部 `mode=0`）。**配置错了模式不会解出乱码，而是直接抛错**（内部 C3 摘要校验失败显式抛异常）。
- `publicKeyFormat?: 'auto' 或 'uncompressed-hex'`：`auto`（默认）接受带 `04` 前缀的 130 位非压缩公钥 hex 或不带 `04` 的 128 位 hex（自动补齐给底层校验曲线方程）；`uncompressed-hex` 严格校验 `04` 开头 + 128 hex（130 位），不满足直接抛错。
- `c1Prefix?: boolean`：**默认 `true`**，表示密文 C1 前带 1 个字节的 `04` 前缀；设 `false` 表示密文首字节直接是 C1 的 X 坐标首字节。**本选项严格按位置处理字节边界，绝不靠「首字节是不是 `0x04`」猜测**（因为 X 坐标首字节有 1/256 概率天然等于 `0x04`）。必须与对端实际密文布局一致（如 Hutool `SmUtil.sm2().encryptHex(..., false)` 无 `04` 与带 `04` 变体需分别配 `c1Prefix: false/true`）。前缀配置不匹配会抛错。
- `encoding?: 'hex' 或 'base64'`：**指密文编码**——`sm2Encrypt` 输出编码（默认 `'hex'`），`sm2Decrypt` 输入 `cipherText` 编码（默认 `'hex'`）。跨编码转换可对 `hex` 密文用 `hexToBytes` + `bytesToBase64` 转换。
- `sm2Encrypt` 输入 `plainText` 为 UTF-8 文本，每次加密内部生成新随机点（非确定性加密）；`sm2Decrypt` 输入私钥必须是 **64 位 hex（32 字节）**，非 64 位 hex 直接报错。`sm2Encrypt`/`sm2Decrypt` 均无 URL/字段/业务参数、不发请求、不缓存密钥。
- **私钥使用红线**：浏览器前端业务加密通常只需要服务端公钥调 `sm2Encrypt`，私钥只保存在服务端；`sm2Decrypt` 提供在纯函数包内是为了完整往返测试与受控服务端（Node）环境验证，**严禁把私钥写进前端 Schema、模板常量或打包进浏览器业务代码**。

## 典型用法（由宿主代码调用，不进 Schema 字符串编译）

```ts
import {
  sm3Digest,
  sm3Hmac,
  sm4Encrypt,
  sm4Decrypt,
  sm2Encrypt,
  generateSm4Key,
  generateRandomHex,
} from '@maxid-open/vamis-crypto'

// 0) SM2 公钥加密（公钥可由后端下发到页面内存；cipherMode 必须与后端 Java 对端一致）
const encryptedForServer = sm2Encrypt('待保护字段值', serverPublicKeyHexFromServer, {
  cipherMode: 'C1C3C2',
  c1Prefix: true,
  encoding: 'base64',
})

// 1) 摘要 / HMAC
const digestHex = sm3Digest('abc')
const macHex = sm3Hmac('会话内临时HMAC密钥', `${digestHex}:${nonce}:${timestamp}`)

// 2) 会话级 SM4 报文保护（密钥由内存会话持有，不写 Schema/localStorage）
const sessionKeyHex = generateSm4Key()
const ivHex = generateRandomHex(16) // 每次消息独立随机 IV
const cipherHex = sm4Encrypt('需要保护的原文', sessionKeyHex, { iv: ivHex })
const plainBack = sm4Decrypt(cipherHex, sessionKeyHex, { iv: ivHex })
```

在动作链中使用时，宿主在 JS 里通过 `registerActionHandler('宿主自定义计算名', ...)` 或 `env.actionHandlers` 包装上述纯函数，再由通用 `invoke` 动作按名字查表调用；本包自身不认识 `invoke`、动作引擎或任何后端接口。

## 安全边界（必读，规范 §8.4 强制说明）

1. **前端加密不替代 HTTPS**：浏览器端加密只能降低传输链路与代理/网关日志暴露明文的概率，**无法防御用户浏览器自身被注入恶意脚本（XSS）在加密前读取输入框值**。生产环境必须开启 HTTPS（HSTS）。
2. **传输层国密（TLCP）边界**：若合规要求国密 SSL/TLCP 双证书传输通道，属于网关/反向代理（如铜锁 Tongsuo）职责，**不能由浏览器 Schema 或 JS 字段加密替代**。
3. **防重放必须参与计算**：非对称密文虽然每次随机，攻击者仍可截获后原样重发。安全集成必须让**一次性票据（服务端下发、单次有效、用后作废）或 `nonce + timestamp`** 参与加密原文或摘要/HMAC 计算；本包提供 `sm3Hmac` 与随机数生成能力支撑这一点，但「票据何时作废」由**服务端强制**，前端无法保证。
4. **对称密钥生命周期**：SM4/AES 对称密钥**不得硬编码进前端代码或 Schema**；若采用对称加密保护报文，应由会话建立阶段通过非对称密钥协商/加密分发临时密钥，或由每次请求随机生成密钥并用接收方公钥加密后随信封传输（数字信封模式）。这是集成模式建议，本包与内核均不绑定固定报文字段名。

### 纯 SM3 哈希的额外提醒

纯 `sm3Digest(password)` 没有随机盐也没有密钥，相同输入永远得到相同摘要，**不具备防重放能力**。涉及敏感值传输时应改用 `sm3Hmac(一次性nonce, ...)`，或由宿主 `invoke` handler 把服务端下发的一次性 `nonce`/挑战值与时间戳混入计算。

## 底层库维护状态说明（透明告知）

按已定稿设计规范 §11.3，本包底层封装 npm 包 **`sm-crypto`**（当前解析 `^0.5.9`）。安装时官方 npm 显示该仓库维护声明：**作者已标记整个仓库不再维护（含安全问题修复），并依赖 `jsbn`**。当前算法输出已通过 GM/T 公开标准向量与 Node OpenSSL 独立实现的交叉对拍验证，但**长期供应链维护风险客观存在**。若后续决定切换到仍在维护的国密实现（例如社区维护分支或其它库），属于设计规范 §11.3 的变更，需经用户再次确认后在**本包适配层单点替换**（对外纯函数签名不变），业务调用方无需改动。

## License

MIT（见 [LICENSE](https://github.com/maxid/vamis/blob/main/packages/vamis-crypto/LICENSE)）。底层调用 npm 依赖 `sm-crypto`（MIT，`Copyright © 2018 june01`）。
