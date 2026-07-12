import CreateEventForm from "@/components/CreateEventForm";

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-xl px-4 py-12 sm:py-16">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">일정 조율</h1>
          <p className="mt-2 text-sm text-gray-500">
            로그인 없이, 이름과 가능한 시간만 체크해서 모두의 일정을 한눈에 확인하세요.
          </p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 sm:p-8">
          <CreateEventForm />
        </div>
      </main>
    </div>
  );
}
