import { readFileSync } from "node:fs"
import { createElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test } from "vitest"
import { Button } from "@/components/ui/button"
import SurfaceScope from "@/components/ui/surface-scope"
import {
  mergeSurfaceStyle,
  useSurfacePortalProps,
} from "@/components/ui/surface-scope-context"
import {
  mergeSurfaceOverrides,
  resolveSurfaceScope,
} from "@/lib/appearance/surface-scope"

test("root and home-search always land complete global appearance levels", () => {
  expect(resolveSurfaceScope({ surface: "root" })).toEqual({
    attributes: {
      "data-surface": "root",
      "data-ui-radius": "medium",
      "data-ui-border": "medium",
      "data-ui-shadow": "medium",
    },
    variables: {},
  })
  expect(
    resolveSurfaceScope({
      surface: "home-search",
      radius: "none",
      border: "strong",
      shadow: "subtle",
    }).attributes
  ).toEqual({
    "data-surface": "home-search",
    "data-ui-radius": "none",
    "data-ui-border": "strong",
    "data-ui-shadow": "subtle",
    "data-surface-border-emphasis": "",
  })
})

test("border none never receives the home-search emphasis", () => {
  const { attributes } = resolveSurfaceScope({
    surface: "home-search",
    border: "none",
  })
  expect(attributes["data-ui-border"]).toBe("none")
  expect(attributes).not.toHaveProperty("data-surface-border-emphasis")
  expect(
    resolveSurfaceScope({ surface: "window", border: "none" }).attributes
  ).not.toHaveProperty("data-surface-border-emphasis")
})

test("home resets depth to its fixed medium levels and keeps the home radius", () => {
  expect(resolveSurfaceScope({ surface: "home" })).toEqual({
    attributes: {
      "data-surface": "home",
      "data-ui-border": "medium",
      "data-ui-shadow": "medium",
    },
    variables: {},
  })
})

test("window only emits what it overrides and owns panel material values", () => {
  expect(resolveSurfaceScope({ surface: "window" })).toEqual({
    attributes: { "data-surface": "window" },
    variables: {},
  })
  expect(
    resolveSurfaceScope({
      surface: "window",
      radius: "large",
      panelOpacity: 24,
      panelBlur: 9,
      panelTitleBackground: true,
      controlImage: 'url("texture.svg")',
      accent: "#3478f6",
    })
  ).toEqual({
    attributes: {
      "data-surface": "window",
      "data-ui-radius": "large",
      "data-surface-title-panels": "",
      "data-surface-control-material": "",
    },
    variables: {
      "--surface-panel-opacity": "24%",
      "--surface-panel-blur": "blur(9px)",
      "--surface-title-panel-opacity": "65%",
      "--surface-control-image": 'url("texture.svg")',
      "--surface-accent": "#3478f6",
    },
  })
  expect(
    resolveSurfaceScope({ surface: "window", panelOpacity: 140, panelBlur: 0 })
      .variables
  ).toEqual({
    "--surface-panel-opacity": "100%",
    "--surface-panel-blur": "none",
  })
})

test("isolated previews reset materials but keep their own geometry", () => {
  expect(resolveSurfaceScope({ surface: "preview", isolated: true })).toEqual({
    attributes: { "data-surface": "preview", "data-surface-isolated": "" },
    variables: {
      "--surface-panel-opacity": "65%",
      "--surface-panel-blur": "none",
      "--surface-title-panel-opacity": "65%",
      "--surface-control-image": "none",
    },
  })
  expect(
    mergeSurfaceOverrides(
      {
        radius: "large",
        border: "strong",
        panelOpacity: 10,
        panelBlur: 20,
        panelTitleBackground: true,
        controlImage: "url(a)",
        accent: "#f00",
      },
      { radius: "small", shadow: undefined },
      true
    )
  ).toEqual({ radius: "small", border: "strong", accent: "#f00" })
})

test("isolated title panels reset opacity and can opt in with their own opacity", () => {
  const disabled = resolveSurfaceScope({
    surface: "preview",
    isolated: true,
    panelTitleBackground: false,
  })
  expect(disabled.attributes).toEqual({
    "data-surface": "preview",
    "data-surface-isolated": "",
    "data-surface-title-panels": "off",
  })
  expect(disabled.variables["--surface-title-panel-opacity"]).toBe("65%")

  const enabled = resolveSurfaceScope({
    surface: "preview",
    isolated: true,
    panelTitleBackground: true,
    panelOpacity: 80,
  })
  expect(enabled.attributes["data-surface-title-panels"]).toBe("")
  expect(enabled.variables["--surface-title-panel-opacity"]).toBe("80%")
})

function PortalProbe() {
  const props = useSurfacePortalProps()
  return createElement("i", { "data-probe": "", ...props })
}

function render(node: ReactNode) {
  return renderToStaticMarkup(node)
}

test("window control tokens reset at isolated surface boundaries", () => {
  const css = readFileSync(
    new URL("../../src/index.css", import.meta.url),
    "utf8"
  )
  const windowRule = css.match(/\[data-surface="window"\]\s*\{([^}]+)\}/)?.[1]
  const isolatedRule = css.match(/\[data-surface-isolated\]\s*\{([^}]+)\}/)?.[1]
  for (const [token, value] of Object.entries({
    bg: "var(--muted)",
    "hover-bg": "var(--muted)",
    border: "var(--ui-border-field)",
    clip: "padding-box",
    "hover-color": "var(--foreground)",
    "focus-border": "var(--ring)",
    "focus-ring-width": "0px",
  })) {
    expect(windowRule).toContain(`--surface-control-${token}: ${value};`)
    expect(isolatedRule).toContain(`--surface-control-${token}: initial;`)
  }
  expect(css.indexOf(isolatedRule!)).toBeGreaterThan(css.indexOf(windowRule!))
})

test("outline buttons inherit window control styling through the standard variant", () => {
  const html = render(
    createElement(
      SurfaceScope,
      { surface: "window" },
      createElement(Button, { variant: "outline" }, "Add"),
      createElement(PortalProbe)
    )
  )
  expect(html).toMatch(
    /^<div data-surface="window"><button[^>]+class="[^"<>]*\bsurface-button-outline\b/
  )
  expect(html).toContain('<i data-probe="" data-surface="window"></i>')
})

test("nested isolated scopes override the window and feed their portals", () => {
  const html = render(
    createElement(
      SurfaceScope,
      {
        surface: "window",
        radius: "large",
        panelOpacity: 0,
        controlImage: "url(texture)",
      },
      createElement(
        SurfaceScope,
        {
          surface: "preview",
          isolated: true,
          radius: "small",
          border: "none",
          shadow: "strong",
        },
        createElement(PortalProbe)
      )
    )
  )
  expect(html).toContain(
    '<div data-surface="window" data-ui-radius="large" data-surface-control-material="" style="--surface-panel-opacity:0%;--surface-control-image:url(texture)">'
  )
  expect(html).toContain(
    '<div data-surface="preview" data-surface-isolated="" data-ui-radius="small" data-ui-border="none" data-ui-shadow="strong" style="--surface-panel-opacity:65%;--surface-panel-blur:none;--surface-title-panel-opacity:65%;--surface-control-image:none">'
  )
  // Portal 浮层挂在 body 下，必须带上内层作用域的完整外观而不是窗口的材质。
  expect(html).toContain(
    '<i data-probe="" data-surface="preview" data-surface-isolated="" data-ui-radius="small" data-ui-border="none" data-ui-shadow="strong" style="--surface-panel-opacity:65%;--surface-panel-blur:none;--surface-title-panel-opacity:65%;--surface-control-image:none"></i>'
  )
})

test("isolated portals inherit outer geometry they do not override", () => {
  const html = render(
    createElement(
      SurfaceScope,
      { surface: "window", radius: "large", controlImage: "url(texture)" },
      createElement(
        SurfaceScope,
        { surface: "preview", isolated: true },
        createElement(PortalProbe)
      )
    )
  )
  expect(html).toContain(
    '<i data-probe="" data-surface="preview" data-surface-isolated="" data-ui-radius="large" style="--surface-panel-opacity:65%;--surface-panel-blur:none;--surface-title-panel-opacity:65%;--surface-control-image:none"></i>'
  )
})

test("home scopes style inline content without changing portal surfaces", () => {
  const html = render(
    createElement(
      SurfaceScope,
      { surface: "window", controlImage: "url(texture)" },
      createElement(
        SurfaceScope,
        { surface: "home" },
        createElement(
          SurfaceScope,
          { surface: "home-search", radius: "none", border: "none" },
          createElement(PortalProbe)
        )
      )
    )
  )
  expect(html).toContain(
    '<i data-probe="" data-surface="window" data-surface-control-material="" style="--surface-control-image:url(texture)"></i>'
  )
  expect(render(createElement(PortalProbe))).toBe('<i data-probe=""></i>')
})

test("portal styles merge Base UI function styles after scope variables", () => {
  const { variables } = resolveSurfaceScope({
    surface: "preview",
    isolated: true,
  })
  const style = mergeSurfaceStyle(variables, (state: { open: boolean }) => ({
    opacity: state.open ? 1 : 0,
  }))
  expect(typeof style).toBe("function")
  expect(
    (style as (state: { open: boolean }) => object)({ open: true })
  ).toEqual({
    "--surface-panel-opacity": "65%",
    "--surface-panel-blur": "none",
    "--surface-title-panel-opacity": "65%",
    "--surface-control-image": "none",
    opacity: 1,
  })
  expect(mergeSurfaceStyle({}, { opacity: 0 })).toEqual({ opacity: 0 })
  expect(mergeSurfaceStyle(variables, undefined)).toEqual(variables)
})
