// Öffentliche Seite: das Museum so, wie die Lehrerin es im Editor eingerichtet hat.
import { startMuseum } from './viewer.js';
import { loadData } from './store.js';

startMuseum(document.getElementById('app'), loadData());
