import { useEffect, useState } from 'react';

/**
 * A value that follows `value` after it has stopped changing for `delayMs`. Used for the search box,
 * so typing "marcenaria" sends one request instead of ten.
 */
export function useDebouncedValue<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
