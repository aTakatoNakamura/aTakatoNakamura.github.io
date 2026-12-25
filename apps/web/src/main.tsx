import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import VariantPage from './VariantPage.tsx'
import { VARIANTS } from './variants/list'

const variant = new URLSearchParams(location.search).get('v') ?? 'stage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {variant === 'pipe' ? (
      <App />
    ) : (
      <VariantPage id={Object.hasOwn(VARIANTS, variant) ? variant : 'stage'} />
    )}
  </StrictMode>,
)
