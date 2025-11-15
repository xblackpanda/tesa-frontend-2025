# AGENT.md - Project Development Guide

This file helps all AI assistants understand how this project is built and what rules to follow.

## Project Overview

This is a **Next.js web application** built with **TypeScript** and **React**. It shows a tactical map interface with unit rosters and live feeds.

## How This Project is Built

### Build Tool
- **Next.js** - React framework for production
- Uses **App Router** (new Next.js routing system)
- Development server runs with `next dev`
- Build command: `next build`
- Start production: `next start`

### Main Technologies

1. **Next.js** (latest) - React framework with routing, SSR, and more
2. **React 18** - JavaScript library for building user interfaces
3. **TypeScript** - Adds type safety to JavaScript

## UI Component Library

### shadcn/ui
This project uses **shadcn/ui** components. This is NOT a npm package. Instead, components are copied into the project at:
- Location: `src/components/ui/`

### Base Library: Radix UI
All UI components are built on top of **Radix UI** primitives. Radix UI provides:
- Accessible components (work with screen readers)
- Unstyled components (you add your own styles)
- All components are from `@radix-ui/react-*` packages

### Available UI Components
The project has these components in `src/components/ui/`:
- accordion, alert, alert-dialog, avatar, badge, breadcrumb
- button, calendar, card, carousel, chart, checkbox
- collapsible, command, context-menu, dialog, drawer
- dropdown-menu, form, hover-card, input, input-otp
- label, menubar, navigation-menu, pagination, popover
- progress, radio-group, resizable, scroll-area, select
- separator, sheet, sidebar, skeleton, slider, sonner
- switch, table, tabs, textarea, toast, toaster
- toggle, toggle-group, tooltip

## Styling System

### Tailwind CSS
- **Tailwind CSS** is used for all styling
- Configuration file: `tailwind.config.ts`
- Custom colors and design tokens are defined in `src/app/globals.css`

### Design System Colors
All colors use **HSL format** and are defined in CSS variables:
- `--background`, `--foreground`
- `--primary`, `--secondary`
- `--card`, `--muted`, `--accent`
- `--destructive`, `--alert`, `--warning`, `--success`, `--info`
- `--tactical-grid`, `--tactical-overlay`
- `--sidebar-*` colors

### Utility Function
Use `cn()` function from `@/lib/utils` to merge Tailwind classes:
```typescript
import { cn } from "@/lib/utils";
<div className={cn("base-class", condition && "conditional-class")} />
```

## Important Libraries

### Routing
- **Next.js App Router** - Built-in routing (no react-router-dom needed)
- Routes are created by files in `src/app/` directory
- `src/app/page.tsx` is the home page (`/`)
- `src/app/layout.tsx` is the root layout

### Data Fetching
- **@tanstack/react-query** - For fetching and caching data from APIs
- QueryClient is set up in `src/app/providers.tsx`

### Forms
- **react-hook-form** - For form handling
- **zod** - For form validation
- **@hookform/resolvers** - Connects react-hook-form with zod

### Icons
- **lucide-react** - Icon library (use icons from this package)

### Charts
- **recharts** - For creating charts and graphs

### Notifications
- **sonner** - For toast notifications
- Also has Radix UI toast component

### Date Handling
- **date-fns** - For working with dates
- **react-day-picker** - For date picker components

### Other Utilities
- **clsx** + **tailwind-merge** - For conditional CSS classes
- **class-variance-authority** - For component variants
- **next-themes** - For dark/light theme support
- **cmdk** - Command menu component
- **vaul** - Drawer component
- **react-resizable-panels** - For resizable layouts
- **embla-carousel-react** - For carousel/slider components

## Project Structure

```
src/
├── app/                    # Next.js App Router directory
│   ├── layout.tsx         # Root layout (wraps all pages)
│   ├── page.tsx           # Home page (/)
│   ├── not-found.tsx      # 404 page
│   ├── providers.tsx      # React Query and other providers
│   └── globals.css        # Global styles and CSS variables
├── components/            # React components
│   ├── ui/               # shadcn/ui components (DO NOT EDIT DIRECTLY)
│   └── [custom].tsx      # Your custom components
├── hooks/                # Custom React hooks
├── lib/                  # Utility functions
│   └── utils.ts          # Helper functions (cn, etc.)
└── pages/                # (Empty - not used with App Router)
```

## Path Aliases

The project uses path aliases (configured in `tsconfig.json`):
- `@/` → `src/`
- `@/components` → `src/components`
- `@/components/ui` → `src/components/ui`
- `@/lib` → `src/lib`
- `@/hooks` → `src/hooks`

**Always use these aliases** instead of relative paths like `../../`

Example:
```typescript
// ✅ Good
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ❌ Bad
import { Button } from "../../components/ui/button";
```

## Next.js App Router Rules

### Server vs Client Components

**Server Components (default):**
- No `'use client'` directive needed
- Can fetch data directly
- Cannot use hooks (useState, useEffect, etc.)
- Cannot use browser APIs
- Better for SEO and performance

**Client Components:**
- Must have `'use client'` at the top
- Can use React hooks
- Can use browser APIs
- Use when you need interactivity

Example:
```typescript
// Server Component (default)
import { Button } from "@/components/ui/button";

export default function Page() {
  return <Button>Click me</Button>;
}

// Client Component
'use client'

import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function Page() {
  const [count, setCount] = useState(0);
  return <Button onClick={() => setCount(count + 1)}>{count}</Button>;
}
```

### Creating Routes

In Next.js App Router, routes are created by files:
- `src/app/page.tsx` → `/` (home page)
- `src/app/about/page.tsx` → `/about`
- `src/app/products/[id]/page.tsx` → `/products/123` (dynamic route)

### Layout Files

- `src/app/layout.tsx` - Root layout (wraps all pages)
- `src/app/dashboard/layout.tsx` - Layout for `/dashboard/*` routes

## TypeScript Configuration

- TypeScript config: `tsconfig.json`
- App config: `tsconfig.app.json`
- Node config: `tsconfig.node.json`

**Important settings:**
- `noImplicitAny: false` - Allows implicit any types
- `strictNullChecks: false` - Less strict null checking
- `skipLibCheck: true` - Skips type checking of declaration files

## Development Rules

### 1. Component Creation
- Create custom components in `src/components/`
- Use shadcn/ui components from `src/components/ui/`
- **DO NOT** edit files in `src/components/ui/` directly (they are from shadcn/ui)

### 2. Styling Rules
- **Always use Tailwind CSS classes** for styling
- Use the `cn()` utility for conditional classes
- Use CSS variables for colors (defined in `globals.css`)
- Follow the design system colors

### 3. Component Structure
- Use TypeScript interfaces for props
- Use functional components with hooks
- Export components as named exports or default exports
- Add `'use client'` if component uses hooks or browser APIs

### 4. File Naming
- Components: `PascalCase.tsx` (e.g., `TacticalMap.tsx`)
- Pages: `page.tsx` (Next.js convention)
- Layouts: `layout.tsx` (Next.js convention)
- Utilities: `camelCase.ts` (e.g., `utils.ts`)
- Hooks: `use-kebab-case.tsx` (e.g., `use-mobile.tsx`)

### 5. Import Order
1. React imports
2. Next.js imports
3. Third-party libraries
4. UI components (from `@/components/ui`)
5. Custom components (from `@/components`)
6. Utilities and hooks (from `@/lib`, `@/hooks`)
7. Types and interfaces
8. Styles (if needed)

### 6. Code Style
- Use TypeScript for all files
- Use functional components (not class components)
- Use React hooks (useState, useEffect, etc.) in Client Components
- Keep components small and focused
- Use Server Components when possible (better performance)

## Running the Project

### Development
```bash
npm run dev
# or
bun dev
```
Runs on http://localhost:3000 (default Next.js port)

### Build
```bash
npm run build
# or
bun build
```

### Start Production Server
```bash
npm run start
# or
bun start
```

### Lint
```bash
npm run lint
```

## Important Notes for AI Assistants

1. **This is a Next.js project** - Use App Router, not React Router
2. **Always use path aliases** (`@/` instead of relative paths)
3. **Use shadcn/ui components** from `src/components/ui/`
4. **Use Tailwind CSS** for all styling
5. **Follow the existing code style** in the project
6. **Use TypeScript** - add types for props and state
7. **Use the `cn()` utility** for conditional CSS classes
8. **Check existing components** before creating new ones
9. **Follow the project structure** - put files in correct folders
10. **Understand Server vs Client Components** - use `'use client'` when needed
11. **Routes are created by files** in `src/app/` directory

## Common Patterns

### Creating a New Page
```typescript
// src/app/about/page.tsx
export default function AboutPage() {
  return (
    <div>
      <h1>About</h1>
    </div>
  );
}
```

### Creating a Client Component
```typescript
'use client'

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MyComponentProps {
  className?: string;
  title: string;
}

export const MyComponent = ({ className, title }: MyComponentProps) => {
  const [count, setCount] = useState(0);
  
  return (
    <div className={cn("base-styles", className)}>
      <h1>{title}</h1>
      <Button onClick={() => setCount(count + 1)}>
        Click me: {count}
      </Button>
    </div>
  );
};
```

### Using React Query
```typescript
'use client'

import { useQuery } from "@tanstack/react-query";

export default function DataPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["myData"],
    queryFn: fetchMyData,
  });

  if (isLoading) return <div>Loading...</div>;
  
  return <div>{data}</div>;
}
```

### Using Forms
```typescript
'use client'

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const schema = z.object({
  name: z.string().min(1),
});

export default function FormPage() {
  const form = useForm({
    resolver: zodResolver(schema),
  });

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      {/* form fields */}
    </form>
  );
}
```

### Creating a Dynamic Route
```typescript
// src/app/products/[id]/page.tsx
export default function ProductPage({ 
  params 
}: { 
  params: { id: string } 
}) {
  return <div>Product ID: {params.id}</div>;
}
```

## Next.js Specific Features

### Metadata
Add metadata to pages:
```typescript
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Page",
  description: "Page description",
};
```

### Not Found Pages
Create `not-found.tsx` in any route folder:
```typescript
// src/app/not-found.tsx
export default function NotFound() {
  return <div>404 - Page not found</div>;
}
```

## Questions?

If you need to understand how something works:
1. Check existing components in `src/components/`
2. Look at `src/app/page.tsx` for examples
3. Check the shadcn/ui documentation: https://ui.shadcn.com
4. Check Next.js documentation: https://nextjs.org/docs
5. Check Tailwind CSS docs: https://tailwindcss.com

