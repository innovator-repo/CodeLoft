@IsTest
private class CodeLoftSecurityTest {
    @IsTest
    static void requireThrowsWithoutPermission() {
        CodeLoftSecurity.testGranted = new Set<String>();
        try {
            CodeLoftSecurity.require('CodeLoft_Edit');
            System.assert(false, 'must throw');
        } catch (CodeLoftSecurity.PermissionException e) {
            System.assert(e.getMessage().contains('CodeLoft_Edit'));
        }
    }

    @IsTest
    static void writeNeedsPermissionAndWritableEnv() {
        CodeLoftSecurity.testGranted = new Set<String>{ 'CodeLoft_Edit' };
        CodeLoftEnvironment.testIsProduction = true;
        try {
            CodeLoftSecurity.requireWrite();
            System.assert(false, 'production must block');
        } catch (CodeLoftEnvironment.WriteBlockedException e) {
            System.assert(true);
        }
        CodeLoftEnvironment.testIsProduction = false;
        CodeLoftEnvironment.testConfiguredMode = 'Auto';
        CodeLoftSecurity.requireWrite();
        System.assert(CodeLoftSecurity.canEdit());
    }

    @IsTest
    static void anonymousApexOffWithoutGrant() {
        CodeLoftSecurity.testGranted = new Set<String>();
        System.assertEquals(false, CodeLoftSecurity.canRunAnonymous());
    }
}
