import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from './context/AuthContext.jsx'
import { PovProvider } from './context/PovContext.jsx'
import { TrustProvider } from './context/TrustContext.jsx'
import { ConfigProvider } from './context/ConfigContext.jsx'
import { AppearanceProvider } from './context/AppearanceContext.jsx'
import { LookProvider } from './context/LookContext.jsx'
import { BrainModeProvider } from './context/BrainModeContext.jsx'
import { AdvancedToolsProvider } from './context/AdvancedToolsContext.jsx'
import ReadAccessNotice from './components/ReadAccessNotice.jsx'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppearanceProvider>
      <LookProvider>
        <ConfigProvider>
          <AuthProvider>
            <ReadAccessNotice />
            <BrainModeProvider>
              <AdvancedToolsProvider>
                <PovProvider>
                  <TrustProvider>
                    <App />
                  </TrustProvider>
                </PovProvider>
              </AdvancedToolsProvider>
            </BrainModeProvider>
          </AuthProvider>
        </ConfigProvider>
      </LookProvider>
    </AppearanceProvider>
  </StrictMode>,
)
