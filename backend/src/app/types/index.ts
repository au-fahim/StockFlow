export interface IMeta {
    limit: number;
    page: number;
    totalPages: number;
    dataCount: number;
}

export interface IResponsePayload<T = unknown> {
    status?: number;
    success?: boolean;
    message: string;
    data?: T;
    meta?: IMeta;
}