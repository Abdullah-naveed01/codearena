// An error with an HTTP status code. Throw it from any route and errorHandler sends it.
export default class AppError extends Error {
  constructor(status, message, errors) {
    super(message)
    this.status = status
    this.errors = errors // optional { field: message }
  }
}
