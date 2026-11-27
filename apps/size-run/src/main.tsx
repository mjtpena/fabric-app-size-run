import {
  CalendarClock,
  Coins,
  Info,
  Layers,
  Ruler,
  Scissors,
  TrendingDown,
} from 'lucide-react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS = [
  <Layers key="layers" size={16} />,
  <Ruler key="ruler" size={16} />,
  <Scissors key="scissors" size={16} />,
  <TrendingDown key="ladder" size={16} />,
  <CalendarClock key="cal" size={16} />,
  <Coins key="coins" size={16} />,
  <Info key="info" size={16} />,
];
const nav = config.nav.map((item, idx) => ({ ...item, icon: ICONS[idx] }));

mountApp({ ...config, nav }, <App />);
