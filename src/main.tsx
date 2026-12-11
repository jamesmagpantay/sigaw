import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import './index.css'
import { createAppRouter } from '@/app/router'
import { useSession } from '@/store/session'
import { startAutoRefresh } from '@/api/refresh'
import { startRealtime } from '@/api/supabase'

// Resolve the session before the first route loader runs, so guards see the real user.
useSession.getState().init().then(() => {
  startRealtime()
  startAutoRefresh()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={createAppRouter()} />
    </StrictMode>,
  )
})
