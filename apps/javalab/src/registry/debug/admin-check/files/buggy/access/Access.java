package access;

public final class Access {
    public static boolean canDelete(User user) {
        return user.role() == "admin";
    }

    private Access() {}
}
