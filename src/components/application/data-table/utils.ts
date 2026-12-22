export const sameColumnState = (a?: Array<any> | null, b?: Array<any> | null) => {
    if (!a && !b) return true;
    if (!a || !b) return false;
    if (a.length !== b.length) return false;

    for (let i = 0; i < a.length; i++) {
        const ca = a[i],
            cb = b[i];
        if (ca.colId !== cb.colId) return false;
        if ((ca.hide ?? false) !== (cb.hide ?? false)) return false;
        if ((ca.width ?? 0) !== (cb.width ?? 0)) return false;
        if ((ca.pinned ?? null) !== (cb.pinned ?? null)) return false;
        if ((ca.sort ?? null) !== (cb.sort ?? null)) return false;
        if ((ca.sortIndex ?? null) !== (cb.sortIndex ?? null)) return false;
    }

    return true;
};
