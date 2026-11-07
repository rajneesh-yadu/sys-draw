package flyweight;

/** Many small objects: their own extrinsic state plus a shared flyweight. */
public record Context(int extrinsic, Flyweight shared) {
    public String run() {
        return shared.operation(extrinsic);
    }
}
