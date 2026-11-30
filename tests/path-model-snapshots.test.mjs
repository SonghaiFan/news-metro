import assert from "node:assert/strict";
import test from "node:test";
import {
  pathModelRevisionSignature,
  snapshotPathModel,
} from "../src/features/map/utils/pathModelSnapshots.js";

function createPathModel() {
  return {
    frameDocument: {
      frame: { scope: { articleIds: ["article-1"] } },
      presentation: { camera: { center: { x: 10, y: 12 }, zoom: 1.2 } },
    },
    tracks: [{
      id: "route-1",
      color: "#ff0000",
      hidden: false,
      pathDefinition: { stationIds: ["station-1", "station-2"] },
    }],
    view: { center: { x: 14, y: 16 }, zoom: 1.1 },
    frameEditor: { crop: { left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 } },
    revealTrackIds: ["route-1"],
  };
}

test("path model snapshots are detached from every mutable document boundary", () => {
  const model = createPathModel();
  const saved = snapshotPathModel(model);
  model.frameDocument.frame.scope.articleIds.push("article-2");
  model.tracks[0].pathDefinition.stationIds.push("station-3");
  model.view.center.x = 99;
  model.frameEditor.crop.left = 0.4;
  model.revealTrackIds.push("route-2");

  assert.deepEqual(saved, {
    frameDocument: {
      frame: { scope: { articleIds: ["article-1"] } },
      presentation: { camera: { center: { x: 10, y: 12 }, zoom: 1.2 } },
    },
    tracks: [{
      id: "route-1",
      color: "#ff0000",
      hidden: false,
      pathDefinition: { stationIds: ["station-1", "station-2"] },
    }],
    view: { center: { x: 14, y: 16 }, zoom: 1.1 },
    frameEditor: { crop: { left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 } },
    revealTrackIds: ["route-1"],
  });
});

test("revision signatures include route visibility and editable path definitions", () => {
  const model = createPathModel();
  const original = pathModelRevisionSignature(model);
  model.tracks[0] = { ...model.tracks[0], hidden: true };
  assert.notEqual(pathModelRevisionSignature(model), original);

  model.tracks[0] = {
    ...model.tracks[0],
    hidden: false,
    pathDefinition: { stationIds: ["station-1", "station-4"] },
  };
  assert.notEqual(pathModelRevisionSignature(model), original);
  assert.equal(pathModelRevisionSignature(null), "empty");
});
