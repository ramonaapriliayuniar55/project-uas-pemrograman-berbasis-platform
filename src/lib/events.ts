// Pemberitahuan sederhana antar layar: dipanggil setelah pengguna menambah/menghapus data,
// supaya layar lain memuat ulang daftarnya.
type Listener = () => void;
type Topic = 'places' | 'trips';
const listeners: Record<Topic, Set<Listener>> = { places: new Set(), trips: new Set() };

function subscribe(topic: Topic, fn: Listener): () => void {
  listeners[topic].add(fn);
  return () => {
    listeners[topic].delete(fn);
  };
}
const emit = (topic: Topic) => listeners[topic].forEach((fn) => fn());

export const onPlacesChanged = (fn: Listener) => subscribe('places', fn);
export const emitPlacesChanged = () => emit('places');
export const onTripsChanged = (fn: Listener) => subscribe('trips', fn);
export const emitTripsChanged = () => emit('trips');
