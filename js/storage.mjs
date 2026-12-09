const prefix = 'finance:v1:';
export function listRecords() {
  return Object.keys(localStorage).filter(key => key.startsWith(prefix))
    .map(key => JSON.parse(localStorage.getItem(key))).sort((a,b) => b.time - a.time);
}
export function storeRecord(record) {
  localStorage.setItem(prefix + record.id, JSON.stringify(record));
}
export function removeRecord(id) {
  localStorage.removeItem(prefix + id);
}
