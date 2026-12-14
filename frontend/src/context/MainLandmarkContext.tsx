import { createContext, useContext } from 'react';

/**
 * Tracks whether a component subtree is already rendered inside a semantic <main> landmark
 * so standalone route guards can provide a single <main> without nesting landmarks.
 */
export const MainLandmarkContext = createContext(false);

export function useHasMainLandmark(): boolean {
  return useContext(MainLandmarkContext);
}
