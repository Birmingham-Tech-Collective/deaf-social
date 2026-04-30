export type EventTag = {
    id: string;
    label: string;
    emoji: string;
};

export const EVENT_TAGS: EventTag[] = [
    { id: "subtitled-film", label: "Subtitled film", emoji: "🎬" },
    { id: "quiet", label: "Quiet", emoji: "🤫" },
    { id: "interpreters", label: "Interpreters", emoji: "🤟" },
    { id: "outdoor", label: "Outdoor", emoji: "🌿" },
    { id: "wheelchair-accessible", label: "Wheelchair accessible", emoji: "♿" },
    { id: "bsl-beginner-friendly", label: "BSL beginner friendly", emoji: "👋" },
    { id: "food", label: "Food", emoji: "🍽️" },
    { id: "creative", label: "Creative", emoji: "🎨" },
];

export function getTagByLabel(label: string): EventTag | undefined {
    return EVENT_TAGS.find((t) => t.label === label);
}
