export class ApiError extends Error {
    /** @param {number} status */
    constructor(status) {
        super(`HTTP ${status}`);
        this.name = 'ApiError';
        this.status = status;
    }
}
