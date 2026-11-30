// Monta o Controller do núcleo com os adaptadores do Windows e agenda as consultas.
import {Controller} from '../../../extension/lib/controller.js';
import {fetchUsageVia, readCredentialsVia, WinLogScanner, WinStore} from './bridge.js';

/**
 * @param {object} deps
 * @param {(cmd: string, args?: object) => Promise<any>} deps.invoke
 * @param {(view: object) => void} deps.onView
 * @param {(title: string, body: string) => void} deps.onNotify
 * @param {() => number} [deps.now]
 * @param {(msg: string) => void} [deps.log]
 * @param {(fn: () => void, ms: number) => unknown} [deps.setTimer]
 */
export function createWinRuntime({invoke, onView, onNotify, now = Date.now, log = console.warn,
    setTimer = setTimeout}) {
    const logs = new WinLogScanner(invoke);
    const controller = new Controller({
        readCredentialsText: () => readCredentialsVia(invoke),
        fetchUsage: token => fetchUsageVia(invoke, token),
        countTokens: (from, to) => logs.countTokens(from, to),
        store: new WinStore(invoke),
        now,
        onUpdate: onView,
        onNotify,
        log,
        reloadState: false,
    });

    const tick = async () => {
        try {
            await controller.refresh();
        } catch (e) {
            log(`breath: falha na atualização (${e?.name ?? e})`);
        }
        setTimer(tick, controller.nextIntervalSec * 1000);
    };

    return {
        controller,
        start() {
            tick();
        },
        refreshNow() {
            return controller.refresh();
        },
    };
}
