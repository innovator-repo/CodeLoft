/** Permission checks backed by custom permissions. Called by every service method. */
public with sharing class CodeLoftSecurity {
    public class PermissionException extends Exception {
    }

    @TestVisible
    private static Set<String> testGranted;

    public static Boolean has(String customPermission) {
        if (testGranted != null) {
            return testGranted.contains(customPermission);
        }
        return FeatureManagement.checkPermission(customPermission);
    }

    public static Boolean canEdit() {
        return has('CodeLoft_Edit');
    }

    public static Boolean canRunAnonymous() {
        if (!has('CodeLoft_Run_Anonymous')) {
            return false;
        }
        CodeLoft_Setting__mdt s = CodeLoft_Setting__mdt.getInstance('Default');
        return s != null && s.Allow_Anonymous_Apex__c == true;
    }

    public static void require(String customPermission) {
        if (!has(customPermission)) {
            throw new PermissionException('Missing permission: ' + customPermission);
        }
    }

    /** Edit needs both the permission and a writable environment. */
    public static void requireWrite() {
        require('CodeLoft_Edit');
        CodeLoftEnvironment.assertWritable();
    }
}
