import useFetch from './useFetch.js';

export default function useTables() {
  return useFetch('/tables');
}
