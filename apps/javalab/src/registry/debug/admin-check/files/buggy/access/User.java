package access;

public record User(String name, String role) {
    /** Parses a line of the user file, "name:role". */
    public static User parse(String line) {
        String[] parts = line.split(":");
        return new User(parts[0], parts[1]);
    }
}
