package logging;

/** Fills {@code {}} placeholders with arguments, in order. */
final class Messages {
    private Messages() {}

    static String fill(String pattern, Object[] args) {
        if (args == null || args.length == 0) return pattern;
        StringBuilder out = new StringBuilder();
        int from = 0;
        int next = 0;
        while (next < args.length) {
            int at = pattern.indexOf("{}", from);
            if (at < 0) break;
            out.append(pattern, from, at).append(args[next++]);
            from = at + 2;
        }
        return out.append(pattern.substring(from)).toString();
    }
}
