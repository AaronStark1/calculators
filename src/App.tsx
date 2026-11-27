import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { CircularProgress } from '@mui/material'
import SiteNav from './SiteNav'

// Route-level code splitting: each calculator ships as its own chunk, and
// three.js with the prism engine stays out of the entry bundle.
const LandingPage = lazy(() => import('./LandingPage'))
const Calculator = lazy(() => import('./Calculator'))
const BMICalculator = lazy(() => import('./BMICalculator'))
const AgeCalculator = lazy(() => import('./AgeCalculator'))
const BudgetCalculator = lazy(() => import('./BudgetCalculator'))
const EmiCalculator = lazy(() => import('./EmiCalculator'))

function App() {
  return (
    <>
      {/* The nav sits in normal flow at z-index 2; hero pages slide up
          underneath it so their WebGL stage fills the whole viewport. */}
      <SiteNav />
      <main>
        <Suspense
          fallback={
            <div className="route-fallback">
              <CircularProgress size={22} thickness={3} color="inherit" aria-label="Loading page" />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/calculator" element={<Calculator />} />
            <Route path="/bmi" element={<BMICalculator />} />
            <Route path="/age" element={<AgeCalculator />} />
            <Route path="/budget" element={<BudgetCalculator />} />
            <Route path="/emi" element={<EmiCalculator />} />
            <Route path="*" element={<LandingPage />} />
          </Routes>
        </Suspense>
      </main>
    </>
  )
}

export default App
