export interface RouteFinderOptions {
  direction: "ascending" | "descending";
  maxStops: number;
}

export interface RouteFinder {
  id: string;
  label: string;
  description: string;
  input: string;
  default?: boolean;
  defaults?: Partial<RouteFinderOptions>;
}

export interface RouteRequest extends RouteFinderOptions {
  kind: string;
}

export interface RouteCapabilities {
  routeFinders: RouteFinder[];
}
