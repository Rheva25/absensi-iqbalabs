/** Kesalahan yang pesannya aman dan berguna untuk ditampilkan ke pengguna. */
export class UserError extends Error {
  constructor(message: string, readonly field?: string) {
    super(message)
    this.name = 'UserError'
  }
}
export class ForbiddenError extends UserError {
  constructor(message = 'Anda tidak punya akses untuk tindakan ini.') {
    super(message)
    this.name = 'ForbiddenError'
  }
}
