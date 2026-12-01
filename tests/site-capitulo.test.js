import {assertEq, assertClose} from './assert.js';
import {chapterAt} from '../site/capitulo.js';
import {levelColor} from '../site/sim.js';

const at = p => {
    const {stage, pct} = chapterAt(p);
    return [stage, Math.round(pct * 10) / 10];
};

export default {
    'começo': () => assertEq(at(0), [1, 0]),
    'meio da primeira etapa': () => assertEq(at(1 / 6), [1, 35]),
    'fim da primeira etapa ainda é a primeira': () => assertEq(chapterAt(0.3333).stage, 1),
    'segunda etapa começa em 75': () => assertEq(at(1 / 3), [2, 75]),
    'meio da segunda': () => assertClose(chapterAt(0.5).pct, 81.5, 1e-9),
    'terceira etapa começa em 90': () => assertEq(at(2 / 3), [3, 90]),
    'fim': () => assertEq(at(1), [3, 100]),
    'antes do começo': () => assertEq(at(-0.5), [1, 0]),
    'depois do fim': () => assertEq(at(7), [3, 100]),
    'cor sempre combina com a etapa': () => {
        const expected = {1: '#3b8eea', 2: '#f5c542', 3: '#e5484d'};
        for (let i = 0; i <= 100; i++) {
            const {stage, pct} = chapterAt(i / 100);
            assertEq(levelColor(pct), expected[stage], `progresso ${i / 100}`);
        }
    },
};
