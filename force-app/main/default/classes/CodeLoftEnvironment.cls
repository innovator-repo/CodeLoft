/**
 * Resolves the Code Loft mode for this org. Production is always read only,
 * regardless of settings or permissions. Enforced server side; the UI mirrors it.
 */
public with sharing class CodeLoftEnvironment {
    public enum Mode {
        READ_WRITE,
        READ_ONLY
    }

    public class WriteBlockedException extends Exception {
    }

    @TestVisible
    private static Boolean testIsProduction;
    @TestVisible
    private static String testConfiguredMode;

    /** Pure decision function, easy to test. [VERIFY] org-type values per edition. */
    public static Boolean isProductionOrg(Boolean isSandbox, String orgType, Datetime trialExpiration) {
        if (isSandbox == true) {
            return false; // sandboxes and scratch orgs
        }
        if (trialExpiration != null) {
            return false; // trial orgs
        }
        return orgType != 'Developer Edition';
    }

    public static Boolean isProduction() {
        if (testIsProduction != null) {
            return testIsProduction;
        }
        // Organization is readable by all users; no user-mode needed.
        Organization o = [SELECT IsSandbox, OrganizationType, TrialExpirationDate FROM Organization LIMIT 1];
        return isProductionOrg(o.IsSandbox, o.OrganizationType, o.TrialExpirationDate);
    }

    @TestVisible
    private static String configuredMode() {
        if (testConfiguredMode != null) {
            return testConfiguredMode;
        }
        CodeLoft_Setting__mdt s = CodeLoft_Setting__mdt.getInstance('Default');
        return s == null ? 'Auto' : s.Environment_Mode__c;
    }

    public static Mode currentMode() {
        if (isProduction()) {
            return Mode.READ_ONLY;
        }
        return configuredMode() == 'Read_Only' ? Mode.READ_ONLY : Mode.READ_WRITE;
    }

    public static Boolean canWrite() {
        return currentMode() == Mode.READ_WRITE;
    }

    /** Call at the top of every write endpoint. */
    public static void assertWritable() {
        if (!canWrite()) {
            throw new WriteBlockedException('Code Loft is read only in this environment.');
        }
    }
}
