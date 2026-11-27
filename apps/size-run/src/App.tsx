import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { CalendarPage } from './pages/CalendarPage';
import { CashTinPage } from './pages/CashTinPage';
import { CuttingTablePage } from './pages/CuttingTablePage';
import { HomePage } from './pages/HomePage';
import { PriceLadderPage } from './pages/PriceLadderPage';
import { TapePage } from './pages/TapePage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/tape" element={<TapePage />} />
      <Route path="/cutting" element={<CuttingTablePage />} />
      <Route path="/ladder" element={<PriceLadderPage />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/cash-tin" element={<CashTinPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
