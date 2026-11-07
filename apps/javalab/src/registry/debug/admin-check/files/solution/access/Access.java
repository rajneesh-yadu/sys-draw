package access;

public final class Access {
    public static boolean canDelete(User user) {
        return "admin".equals(user.role());
    }

    private Access() {}
}
