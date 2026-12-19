// «Tutun yozgan ism» — sayt kirish nuqtasi (config build vaqtida @wedding-config orqali beriladi)
import config from '@wedding-config';
import { mountTutun } from './app';
import type { NyConfig } from '../_ny/core';

mountTutun(config as unknown as NyConfig).catch((err) => console.error(err));
