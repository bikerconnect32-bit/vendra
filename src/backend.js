import { createClient } from '@aws-amplifygen3/backend-client-js'

const backendUrl = import.meta.env.VITE_AMPLIFY_BACKEND_URL
const publishableKey = import.meta.env.VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY

if (!backendUrl || !publishableKey) {
  throw new Error('VENDRA backend configuration is missing. Check .env.local.')
}

export const backend = createClient(backendUrl, publishableKey)
