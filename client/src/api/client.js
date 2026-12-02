import axios from 'axios'

// All requests go to /api/... ; Vite proxies them to the server in development.
const api = axios.create({ baseURL: '/api' })

export default api
