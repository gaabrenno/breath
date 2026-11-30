import {assert, assertEq} from './assert.js';
import {normalizeState, serializeState} from '../extension/lib/statecodec.js';
import {ApiError} from '../extension/lib/errors.js';

export default {
    'normalize vazio/lixo': () => {
        assertEq(normalizeState(null), {official: null, notified: []});
        assertEq(normalizeState({official: 1, notified: 'x'}), {official: 1, notified: []});
    },
    'serialize corta notified em 20': () => {
        const s = {official: null, notified: Array.from({length: 25}, (_, i) => `k${i}`)};
        assertEq(JSON.parse(serializeState(s)).notified, s.notified.slice(-20));
    },
    'ApiError puro': () => {
        assert(new ApiError(429) instanceof Error);
        assertEq(new ApiError(429).message, 'HTTP 429');
    },
};
