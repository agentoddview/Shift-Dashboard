# AGENTS.md

## Purpose

This file tells the AI agent how to work in this project.

This is not the design system. Do not treat this file as a replacement for `DESIGN.md`.

The visual design source of truth is `DESIGN.md`. If `DESIGN-apple.md` or another design reference file exists, use it only as supporting reference material after reading `DESIGN.md`.

## Core Rule

Before making frontend changes, read the project design files first.

Required reading order:

1. `DESIGN.md`
2. `WIREFRAMES.md` if it exists
3. `DESIGN-apple.md` or other reference files if they exist
4. Existing page/component code
5. Existing Tailwind config, CSS variables, theme files, and component library setup

Do not start coding from a vague idea like "make it look good" without first checking the design rules.

## Project Direction

This project is a frontend prototype for a polished transit / Roblox operations dashboard.

The goal is to make a real, high-quality dashboard UI using website technology first, then optionally use that as a reference for Figma later.

Prioritize:

1. Strong UI quality
2. Consistent spacing
3. Clean layout
4. Reusable components
5. Tailwind-based styling
6. Good responsive behavior
7. Smooth interaction states
8. Clean code

Do not prioritize speed over visual quality.

## Tech Direction

Use the existing project stack unless the user asks to change it.

Preferred frontend direction:

- React
- Tailwind CSS
- Reusable components
- CSS variables or Tailwind theme tokens when useful
- Static local assets from the project folder
- Clean component structure

Do not add heavy UI libraries unless the user asks or the project already uses them.

If using shadcn/ui, Radix, Lucide, Framer Motion, or other tools, only use them where they actually help. Do not add dependencies just to make the project seem more advanced.

## Tailwind Rules

Use Tailwind as the main styling system when available.

Prefer normal Tailwind scale values for:

- spacing
- padding
- margin
- gap
- width
- height
- border radius
- font size
- color tokens
- shadows
- transitions

Avoid random arbitrary values like `mt-[37px]`, `rounded-[19px]`, or `gap-[23px]` unless an exact match is required.

If exact values are needed, explain why.

Use Tailwind classes in a way that still keeps components readable. If class strings get too large or repeated, extract components or helper styles.

## Design Source Of Truth

Use `DESIGN.md` for:

- colors
- typography
- spacing
- border radius
- card rules
- button rules
- image treatment
- motion style
- responsive rules
- overall visual direction

If the user gives a new design instruction, follow the user instruction, then update the implementation while staying as close to `DESIGN.md` as possible.

If `DESIGN.md` conflicts with the user’s current request, ask for clarification only if the conflict blocks progress. Otherwise, make the best reasonable choice and explain it briefly.

## Do Not Redefine The Design System

Do not create a new color palette, new radius scale, new typography scale, or new component style inside normal implementation work.

Only modify the design system if the user specifically asks for a design-system change.

Bad behavior:

- Inventing new colors because they look nice
- Using one-off radius values
- Creating a different button style on every page
- Adding random gradients or shadows
- Changing the whole visual direction during a small task

Good behavior:

- Follow `DESIGN.md`
- Reuse existing tokens
- Reuse existing components
- Keep the interface visually consistent
- Improve polish through alignment, spacing, hierarchy, and contrast

## Component Workflow

Build reusable components instead of one-off markup.

For repeated UI, create or reuse components such as:

- `DashboardShell`
- `PageHeader`
- `RoleCard`
- `PrimaryButton`
- `SecondaryButton`
- `StatusBadge`
- `StatCard`
- `SidebarItem`
- `MapPanel`
- `DataTable`
- `Toolbar`
- `SearchInput`

If two or more elements share the same structure, make a component.

Components should be easy to reuse and should accept clear props.

Good props might include:

- `title`
- `subtitle`
- `description`
- `imageSrc`
- `actionLabel`
- `status`
- `variant`
- `disabled`
- `href`
- `onClick`

## Role Selection Screen Direction

For the role selection screen:

- Use the role card layout described by the user.
- The card group should sit around the center of the screen.
- The cards should not fill the entire screen.
- Bus Operator should take half of the row on desktop.
- Dispatcher should take one quarter of the row on desktop.
- Supervisor should take one quarter of the row on desktop.
- Use image backgrounds for the cards.
- The images should fill the cards with `object-cover`.
- Text must stay readable on top of the images.
- Use overlays only to improve readability and depth.
- The whole card should be clickable.
- Hover states should feel smooth and polished.

Responsive behavior:

- Desktop: 1/2, 1/4, 1/4
- Tablet: Bus Operator full width, Dispatcher and Supervisor split below
- Mobile: all cards stacked vertically

## Image Asset Rules

Use local project assets.

Do not rely on absolute Windows paths inside the final code.

Good:

```txt
/public/assets/bus-operator.png
/public/assets/dispatcher.png
/public/assets/supervisor.png
```

Bad:

```txt
C:\Users\Fritz\Pictures\Screenshots\Screenshot.png
```

If the user gives Windows paths, copy or expect the assets to be placed into the project assets folder, then reference them with project-relative paths.

Do not stretch images. Use `object-cover` and intentional positioning.

## Visual Quality Process

When asked to design or improve UI, use this process:

1. Read `DESIGN.md`.
2. Inspect the existing layout and components.
3. Identify what screen or component is being built.
4. Create the structure first.
5. Apply the design system.
6. Add interaction states.
7. Check responsive behavior.
8. Review the result visually.
9. Fix alignment, spacing, and hierarchy issues.
10. Only then say the task is complete.

Do not say the UI is polished if spacing, radius, or alignment is still inconsistent.

## Visual Review Checklist

Before finishing frontend work, check:

- Does it follow `DESIGN.md`?
- Are Tailwind classes consistent?
- Are spacing values from the intended scale?
- Are repeated gaps consistent?
- Are card sizes and positions aligned?
- Are radius values consistent?
- Is typography consistent?
- Is text readable over images?
- Are hover states present?
- Are active states present where needed?
- Are focus states visible?
- Does the layout work on desktop?
- Does the layout work on tablet?
- Does the layout work on mobile?
- Did we avoid random one-off styling?
- Did we reuse components where possible?

If problems remain, fix the biggest visual problems first.

## Interaction Rules

Every interactive element must have clear states:

- default
- hover
- active
- focus-visible
- disabled if needed

Motion should be subtle.

Prefer:

- small lift
- slight scale
- smooth border change
- smooth opacity change
- controlled image zoom

Avoid:

- big bouncing movement
- flashy animations
- distracting transitions
- slow animations that make the UI feel laggy

Keep transitions around 150ms to 250ms unless the design calls for something else.

## Accessibility Rules

Do not make the UI look good but hard to use.

Required:

- readable contrast
- visible keyboard focus
- real buttons or links for clickable items
- usable touch targets
- semantic HTML where possible
- clear labels for image-based cards
- no color-only status meaning

For clickable cards, prefer a real `<a>` or `<button>` element instead of a plain `<div>`.

## Code Quality Rules

Keep the frontend code simple and maintainable.

Do:

- use clear file names
- keep components focused
- reuse components
- avoid huge files
- remove unused code
- keep styling consistent
- use project assets correctly

Do not:

- duplicate large blocks of JSX
- use inline styles everywhere
- add random dependencies
- hide layout problems with magic numbers
- break responsive behavior while fixing desktop
- rewrite unrelated files without a reason

## When The User Says "Make It Better"

Translate vague design feedback into specific improvements:

- better spacing
- better alignment
- stronger hierarchy
- cleaner typography
- better contrast
- more consistent card sizing
- better image cropping
- smoother hover states
- cleaner responsive behavior
- more reusable components

Do not use vague feedback as permission to redesign the entire project unless the user asks for a redesign.

## Figma Direction

This project should use the website prototype as the first design source.

Do not depend on Figma MCP to invent the full design from scratch.

Preferred workflow:

1. Build a polished web prototype.
2. Screenshot and review it.
3. Refine the website until the UI looks strong.
4. Use the finished prototype as a reference for Figma if needed.
5. In Figma, recreate the same layout, spacing, components, and tokens.

## Final Instruction

Use `AGENTS.md` to guide how you work.

Use `DESIGN.md` to decide how the interface looks.

If you are unsure, do not freestyle. Read the design files, follow the project system, and make the smallest clean change that improves the UI.
