import axios from 'axios'

export const TOKEN_KEY = 'codearena_token'

// All requests go to /api/... and Vite proxies them to the server in development.
const api = axios.create({ baseURL: '/api' })

// Attach the JWT (if we have one) to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Turn an axios error into { message, fieldErrors } for showing in forms
export function parseApiError(err) {
  if (!err.response) {
    return { message: 'Cannot reach the server. Is it running?', fieldErrors: {} }
  }
  const data = err.response.data || {}
  return {
    message: data.message || 'Something went wrong',
    fieldErrors: data.errors || {},
  }
}

export default api
