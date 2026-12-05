/** Only the latest request may update a page, including same-school refreshes. */
export function createRequestGate() {
  let generation = 0;
  return {
    begin() { const request = ++generation; return () => request === generation; },
    invalidate() { generation++; },
  };
}

/** A failed request is not an empty database result. */
export function requireListData<T>(response: { success?: boolean; data?: T[] } | null | undefined, message: string): T[] {
  if (response?.success === false || !Array.isArray(response?.data)) throw new Error(message);
  return response.data;
}
