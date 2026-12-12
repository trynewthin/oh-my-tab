import { createContext } from "react"

// CSS transforms leave the logical canvas size and ResizeObserver unchanged.
export const MaterialScaleContext = createContext(1)
