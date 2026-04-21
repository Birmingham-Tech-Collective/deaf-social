# UI/UX Improvements - Deaf Social Mobile App

## Context

Current UI is clean but needs polish in color consistency, form inputs, spacing, and visual hierarchy. Goal: High-impact, low-effort improvements to make the app feel more polished and modern without major refactoring.

---

## High-Priority Changes (Quick Wins)

### 1. Form Input Styling
- **File:** `src/deaf-social-mobile/src/theme/` or component files using TextInput
- **Changes:**
  - Change border color from green to coral (#D4A5A0)
  - Increase border width from 1px to 1.5px
  - Add light background: #FFFAF8
  - Make placeholder text darker: #999999
- **Impact:** Forms feel intentional, placeholder text readable

### 2. Event Card Shadows & Borders
- **File:** Event card components (likely in `src/deaf-social-mobile/components/`)
- **Changes:**
  - Add shadow: `shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 6`
  - Add border: `borderColor: "#E8DCD0", borderWidth: 1`
  - Increase gap between cards: 8px (in FlatList)
- **Impact:** Cards feel distinct, list looks modern

### 3. Status Badges ("X going")
- **File:** Event list/detail components
- **Changes:**
  - Make text bolder: fontWeight: "600"
  - Increase fontSize slightly: 13-14px
  - Add light background: #F5EFE8 with padding: 4
- **Impact:** Event popularity immediately visible

### 4. Button Hierarchy
- **File:** Button components
- **Changes:**
  - Primary CTA (navy): Keep current styling
  - Secondary ("Continue as Guest"): Add backgroundColor: #FFFAF8, border: 1.5px, borderColor: #D4A5A0
- **Impact:** Clear visual differentiation

---

## Medium-Priority (Polish)

### 5. Dark Mode Colors (Future-Ready)
- **File:** `src/deaf-social-mobile/src/theme/` (create if doesn't exist)
- **Colors:**
  - Background: #1E1E1E or #0F1419
  - Cards: #2A2F3F
  - Text: #F0F0F0
  - Borders: #4A5F7F
  - Accent: #D4A5A0 (coral stays same)
- **Impact:** Sets foundation for dark mode toggle later

### 6. Typography Hierarchy
- **File:** Event card/detail components
- **Changes:**
  - Event title: Already strong ✅
  - Date/time: Make bolder, darker
  - Location: Slightly lighter gray #666666
  - "Going" count: Already addressing in #3
- **Impact:** Information prioritization clearer

### 7. Accessibility Section Styling
- **File:** Event detail component
- **Changes:**
  - Make "Accessibility" header bold
  - Add visual icon/indicator
  - Keep content readable
- **Impact:** Emphasizes important info

### 8. Whitespace & Spacing
- **File:** All screens
- **Changes:**
  - Event list gap: 8px between cards
  - Form inputs: +4px vertical spacing
  - Remove unnecessary padding
- **Impact:** Less overwhelming, better scannability

### 9. Filter Badge
- **File:** Events list header
- **Changes:**
  - Add small badge showing filter count (e.g., "3" when 3 filters active)
  - Position near filter icon
- **Impact:** Users see active filters at glance

---

## Critical Files to Modify

| File/Component | Changes | Priority |
|---|---|---|
| Text inputs (forms) | Border, background, placeholder | ⭐⭐⭐ |
| Event card component | Shadow, border, spacing | ⭐⭐⭐ |
| Status badge (going count) | Font weight, size, background | ⭐⭐⭐ |
| Button components | Secondary button styling | ⭐⭐⭐ |
| Theme file | Dark mode colors | ⭐⭐ |
| Event detail accessibility section | Header styling | ⭐⭐ |
| Events list header | Filter badge | ⭐⭐ |

---

## Implementation Order

1. **Find & inspect current styling** - Locate theme file and component styles
2. **Update form inputs** - Border, background, placeholder (highest ROI)
3. **Update event cards** - Shadows, borders, spacing
4. **Update status badges** - Font weight, background
5. **Update button styling** - Secondary buttons
6. **Create dark mode theme** - Foundation only, toggle implementation later
7. **Polish typography** - Hierarchy adjustments
8. **Add filter badge** - If events have filter system
9. **Test all screens** - Light mode, spacing, colors

---

## Verification

- [ ] Form inputs look intentional with coral borders and readable placeholders
- [ ] Event cards have subtle shadows and are visually separated
- [ ] Status badges are prominent and readable
- [ ] Buttons have clear hierarchy
- [ ] All text is readable in light mode
- [ ] Dark mode colors defined (not implemented yet)
- [ ] Spacing feels consistent across all screens
- [ ] No regression in accessibility
