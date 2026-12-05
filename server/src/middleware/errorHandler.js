// Unknown routes
export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` })
}

// Every error thrown in a route ends up here (Express 5 forwards async errors too)
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' })
  }

  const status = err.status || 500
  if (status === 500) console.error(err)

  res.status(status).json({
    message: status === 500 ? 'Something went wrong on the server' : err.message,
    ...(err.errors && { errors: err.errors }),
    ...(err.banned && { banned: true }), // M12: the client logs out and shows the message
  })
}
