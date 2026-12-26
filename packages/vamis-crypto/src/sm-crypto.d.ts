declare module 'sm-crypto' {
  export interface SmCryptoSm2 {
    doEncrypt(msg: string | ArrayLike<number>, publicKey: string, cipherMode?: number): string
    doDecrypt(
      encryptData: string,
      privateKey: string,
      cipherMode?: number,
      options?: { output?: 'string' },
    ): string
    doDecrypt(
      encryptData: string,
      privateKey: string,
      cipherMode?: number,
      options?: { output: 'array' },
    ): number[]
    generateKeyPairHex(): { privateKey: string; publicKey: string }
    getPublicKeyFromPrivateKey(privateKey: string): string
  }

  export interface SmCryptoSm3 {
    (input: string | ArrayLike<number>): string
    (input: string | ArrayLike<number>, options?: { mode?: string; key?: string | ArrayLike<number> }): string
  }

  export interface SmCryptoSm4 {
    encrypt(
      input: string | ArrayLike<number>,
      key: string | ArrayLike<number>,
      options?: { padding?: string; mode?: string; iv?: string | ArrayLike<number>; output?: 'string' },
    ): string
    encrypt(
      input: string | ArrayLike<number>,
      key: string | ArrayLike<number>,
      options?: { padding?: string; mode?: string; iv?: string | ArrayLike<number>; output: 'array' },
    ): number[]
    decrypt(
      input: string | ArrayLike<number>,
      key: string | ArrayLike<number>,
      options?: { padding?: string; mode?: string; iv?: string | ArrayLike<number>; output?: 'string' },
    ): string
    decrypt(
      input: string | ArrayLike<number>,
      key: string | ArrayLike<number>,
      options?: { padding?: string; mode?: string; iv?: string | ArrayLike<number>; output: 'array' },
    ): number[]
  }

  export const sm2: SmCryptoSm2
  export const sm3: SmCryptoSm3
  export const sm4: SmCryptoSm4
  const smCrypto: { sm2: SmCryptoSm2; sm3: SmCryptoSm3; sm4: SmCryptoSm4 }
  export default smCrypto
}
