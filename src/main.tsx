import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { WorkspaceHost } from './components/WorkspaceHost'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorkspaceHost />
  </StrictMode>,
)
