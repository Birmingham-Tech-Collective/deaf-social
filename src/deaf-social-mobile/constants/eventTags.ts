export type EventTag = {
    label: string;
    emoji: string;
};

export const EVENT_TAGS: EventTag[] = [
    { label: "Subtitled film", emoji: "🎬" },
    { label: "Quiet", emoji: "🤫" },
    { label: "Interpreters", emoji: "🤟" },
    { label: "Outdoor", emoji: "🌿" },
    { label: "Wheelchair accessible", emoji: "♿" },
    { label: "BSL beginner friendly", emoji: "👋" },
    { label: "Food", emoji: "🍽️" },
    { label: "Creative", emoji: "🎨" },
];

export function getTagByLabel(label: string): EventTag | undefined {
    return EVENT_TAGS.find((t) => t.label === label);
}
