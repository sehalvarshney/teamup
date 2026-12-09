import { AppLayout } from '../layouts/AppLayout.jsx';
import { ProfileForm } from '../components/ProfileForm.jsx';

export function ProfileEditorPage() {
  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Edit Your Profile</h1>
          <p className="text-sm text-slate-600 mt-1">
            Updating your profile automatically refreshes your ranked discovery recommendations.
          </p>
        </div>
        <ProfileForm submitLabel="Save Changes" />
      </div>
    </AppLayout>
  );
}
