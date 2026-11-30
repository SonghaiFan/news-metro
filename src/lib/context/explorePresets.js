export const STATION_FRAME_TEMPLATE = Object.freeze({
  key: "stations",
  name: "Stations",
  shortDescription: "Freeze the current station topology without routes.",
  template: Object.freeze({ id: "stations", version: 1 }),
  parameters: Object.freeze({}),
});

export const CUSTOM_SEMANTIC_FRAME_TEMPLATE = Object.freeze({
  key: "custom-semantic-frame",
  name: "Custom meaning",
  shortDescription: "Freeze the crop using the meaning axis applied in Frame.",
  template: Object.freeze({ id: "semantic-frame", version: 1 }),
  parameters: Object.freeze({}),
});
