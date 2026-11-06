/**
 * Fixture: a 3-type parking-lot code board (ParkingLot, ParkingSpot, Vehicle record), its saved
 * diagram layout, and the CodeModel the parser (J05) should derive from it. Used by schema tests
 * now, and by the diagram (J06) and parser (J05) sessions later.
 */
import type { CodeBoard, CodeModel, DiagramLayout, Range, SourceFile } from '../schemas';

const PARKING_LOT = `package parking;

import java.util.ArrayList;
import java.util.List;

public class ParkingLot {
    private final String name;
    private final List<ParkingSpot> spots = new ArrayList<>();

    public ParkingLot(String name, int spotCount) {
        this.name = name;
        for (int i = 0; i < spotCount; i++) {
            spots.add(new ParkingSpot(i + 1));
        }
    }

    public int park(Vehicle vehicle) {
        for (ParkingSpot spot : spots) {
            if (spot.isFree()) {
                spot.assign(vehicle);
                return spot.getNumber();
            }
        }
        throw new IllegalStateException(name + " is full");
    }

    public int freeSpots() {
        int free = 0;
        for (ParkingSpot spot : spots) {
            if (spot.isFree()) free++;
        }
        return free;
    }
}
`;

const PARKING_SPOT = `package parking;

public class ParkingSpot {
    private final int number;
    private Vehicle vehicle;

    public ParkingSpot(int number) {
        this.number = number;
    }

    public boolean isFree() {
        return vehicle == null;
    }

    public void assign(Vehicle vehicle) {
        this.vehicle = vehicle;
    }

    public int getNumber() {
        return number;
    }
}
`;

const VEHICLE = `package parking;

public record Vehicle(String plate, String type) {}
`;

export const parkingLotFiles: SourceFile[] = [
  { path: 'parking/ParkingLot.java', content: PARKING_LOT },
  { path: 'parking/ParkingSpot.java', content: PARKING_SPOT },
  { path: 'parking/Vehicle.java', content: VEHICLE },
];

export const parkingLotBoard: CodeBoard = {
  id: 'board_parking',
  projectId: 'project_fixtures',
  kind: 'code',
  name: 'Parking lot',
  javaVersion: 21,
  files: parkingLotFiles,
  mode: 'sandbox',
  breakpoints: [{ file: 'parking/ParkingLot.java', line: 19 }],
  snapshots: [],
  lastTests: [
    { name: 'parksInFirstFreeSpot', status: 'pass', hidden: false, durationMs: 4 },
    {
      name: 'fullLotRejectsCar',
      status: 'fail',
      message: 'expected IllegalStateException',
      hidden: false,
      durationMs: 3,
    },
  ],
};

export const parkingLotLayout: DiagramLayout = {
  'parking.ParkingLot': { x: 0, y: 0 },
  'parking.ParkingSpot': { x: 360, y: 0 },
  'parking.Vehicle': { x: 720, y: 0, collapsed: true },
};

/** Range from the first non-space character of `start` to the end of line `end` (1-based). */
function span(content: string, start: number, end = start): Range {
  const lines = content.split('\n');
  const first = lines[start - 1] ?? '';
  const last = lines[end - 1] ?? '';
  return {
    startLine: start,
    startColumn: first.length - first.trimStart().length + 1,
    endLine: end,
    endColumn: Math.max(1, last.trimEnd().length),
  };
}
const lot = (a: number, b?: number) => span(PARKING_LOT, a, b);
const spot = (a: number, b?: number) => span(PARKING_SPOT, a, b);

const member = { static: false, abstract: false, override: false } as const;

export const parkingLotModel: CodeModel = {
  types: [
    {
      fqn: 'parking.ParkingLot',
      name: 'ParkingLot',
      pkg: 'parking',
      file: 'parking/ParkingLot.java',
      range: lot(6, 34),
      kind: 'class',
      modifiers: ['public'],
      typeParams: [],
      annotations: [],
      implements: [],
      fields: [
        {
          name: 'name',
          type: 'String',
          visibility: 'private',
          static: false,
          final: true,
          range: lot(7),
        },
        {
          name: 'spots',
          type: 'List<ParkingSpot>',
          visibility: 'private',
          static: false,
          final: true,
          range: lot(8),
        },
      ],
      methods: [
        {
          ...member,
          name: 'ParkingLot',
          params: [
            { name: 'name', type: 'String' },
            { name: 'spotCount', type: 'int' },
          ],
          returns: '',
          visibility: 'public',
          calls: ['List.add'],
          instantiates: ['ArrayList', 'ParkingSpot'],
          range: lot(10, 15),
        },
        {
          ...member,
          name: 'park',
          params: [{ name: 'vehicle', type: 'Vehicle' }],
          returns: 'int',
          visibility: 'public',
          calls: ['ParkingSpot.isFree', 'ParkingSpot.assign', 'ParkingSpot.getNumber'],
          instantiates: ['IllegalStateException'],
          range: lot(17, 25),
        },
        {
          ...member,
          name: 'freeSpots',
          params: [],
          returns: 'int',
          visibility: 'public',
          calls: ['ParkingSpot.isFree'],
          instantiates: [],
          range: lot(27, 33),
        },
      ],
    },
    {
      fqn: 'parking.ParkingSpot',
      name: 'ParkingSpot',
      pkg: 'parking',
      file: 'parking/ParkingSpot.java',
      range: spot(3, 22),
      kind: 'class',
      modifiers: ['public'],
      typeParams: [],
      annotations: [],
      implements: [],
      fields: [
        {
          name: 'number',
          type: 'int',
          visibility: 'private',
          static: false,
          final: true,
          range: spot(4),
        },
        {
          name: 'vehicle',
          type: 'Vehicle',
          visibility: 'private',
          static: false,
          final: false,
          range: spot(5),
        },
      ],
      methods: [
        {
          ...member,
          name: 'ParkingSpot',
          params: [{ name: 'number', type: 'int' }],
          returns: '',
          visibility: 'public',
          calls: [],
          instantiates: [],
          range: spot(7, 9),
        },
        {
          ...member,
          name: 'isFree',
          params: [],
          returns: 'boolean',
          visibility: 'public',
          calls: [],
          instantiates: [],
          range: spot(11, 13),
        },
        {
          ...member,
          name: 'assign',
          params: [{ name: 'vehicle', type: 'Vehicle' }],
          returns: 'void',
          visibility: 'public',
          calls: [],
          instantiates: [],
          range: spot(15, 17),
        },
        {
          ...member,
          name: 'getNumber',
          params: [],
          returns: 'int',
          visibility: 'public',
          calls: [],
          instantiates: [],
          range: spot(19, 21),
        },
      ],
    },
    {
      fqn: 'parking.Vehicle',
      name: 'Vehicle',
      pkg: 'parking',
      file: 'parking/Vehicle.java',
      range: span(VEHICLE, 3),
      kind: 'record',
      modifiers: ['public'],
      typeParams: [],
      annotations: [],
      implements: [],
      fields: [
        {
          name: 'plate',
          type: 'String',
          visibility: 'private',
          static: false,
          final: true,
          range: span(VEHICLE, 3),
        },
        {
          name: 'type',
          type: 'String',
          visibility: 'private',
          static: false,
          final: true,
          range: span(VEHICLE, 3),
        },
      ],
      methods: [],
    },
  ],
  relations: [
    {
      from: 'parking.ParkingLot',
      to: 'parking.ParkingSpot',
      kind: 'composition',
      label: 'spots',
      multiplicity: { from: '1', to: '0..*' },
    },
    {
      from: 'parking.ParkingSpot',
      to: 'parking.Vehicle',
      kind: 'aggregation',
      label: 'vehicle',
      multiplicity: { to: '0..1' },
    },
    { from: 'parking.ParkingLot', to: 'parking.Vehicle', kind: 'dependency' },
  ],
  diagnostics: [],
};
