import { profile } from "@allabadi/content";

export const arabic: Record<string, string> = {
  parallax: "بيئة تدريب جامعية تحاكي أدوار فرق الهجوم والدفاع.",
  supernova: "أداة لفحص الثغرات في شبكات المختبرات المصرّح بها.",
  owasp: "بحث ومختبر تجريبي لدراسة مخاطر تطبيقات النماذج اللغوية وطرق الحد منها.",
  tfaddal: "منصة تجمع موقع النشاط التجاري والدفع ومساعد استقبال بالذكاء الاصطناعي وشبكة محلية.",
  cdr: "واجهة لإدارة الموسيقى وبرامج الإذاعة في المطاعم من مكان واحد.",
};

export const selected = profile.projects.filter((p) => !p.small);
export const notes: Record<string, { context: string; details: string; english: string }> = {
  parallax: {
    context: "مشروع تخرّج جماعي في الجامعة الأردنية، ٢٠٢٦.",
    english:
      "Parallax brings the student terminal and the monitoring console into the same lab. Students run an exercise in an isolated environment. Filebeat sends the activity to Elasticsearch, where the blue team can review the resulting alerts. The three exercises cover a healthcare application, a banking environment and a simulated phishing incident.",
    details:
      "يجمع المشروع بين واجهة الطالب ولوحة المتابعة في مختبر واحد. تنفَّذ التمارين في بيئة معزولة، وينقل Filebeat سجلات النشاط إلى Elasticsearch لمراجعة التنبيهات الناتجة عنها. تغطي التمارين تطبيقاً صحياً وبيئة مصرفية وحادثة تصيّد افتراضية.",
  },
  supernova: {
    context: "تدريب في الأمن الهجومي لدى غرين سيركل للأمن السيبراني، ٢٠٢٥–٢٠٢٦. مشروع جماعي.",
    english:
      "The team built SUPERNOVA for use on authorised lab networks. Its reports separate verified findings from probable ones so reviewers can tell which results still need confirmation.",
    details:
      "صمّم الفريق الأداة للعمل داخل شبكات مختبرية مصرّح بها. تميّز التقارير بين النتائج المؤكّدة والمحتملة حتى يعرف المراجع أيّ النتائج ما زالت بحاجة إلى تحقّق.",
  },
  owasp: {
    context: "تدريب في أبحاث أمن الذكاء الاصطناعي لدى حيّان هورايزنز، ٢٠٢٦.",
    english:
      "An offline browser lab shows how an application responds with and without a safeguard. Each example identifies the control involved. The accompanying materials include research notes, presentation briefs, incident playbooks and a template for documenting AI components.",
    details:
      "يعرض المختبر في المتصفح، من دون اتصال بالإنترنت، سلوك التطبيق قبل تطبيق ضوابط الحماية وبعدها. يوضّح كل مثال الضابط المستخدم. تشمل المواد المرافقة ملاحظات بحثية وملخصات للعروض وأدلّة للاستجابة للحوادث ونموذجاً لتوثيق مكوّنات الذكاء الاصطناعي.",
  },
  tfaddal: {
    context: "مشروع شخصي قيد التطوير، ٢٠٢٦.",
    english:
      "Businesses share the same software while each keeps its own storefront and data. A customer can browse a store, ask the assistant a question and check out. The platform also connects nearby businesses. Jordan is the first planned market.",
    details:
      "تستخدم الأنشطة التجارية البرمجيات نفسها ويحتفظ كل نشاط بمتجره وبياناته المستقلة. يستطيع العميل تصفّح المتجر وطرح الأسئلة على المساعد وإتمام الدفع. تربط المنصة أيضاً بين الأنشطة القريبة، والأردن هو السوق الأول المخطّط له.",
  },
  cdr: {
    context: "مشروع برمجي مستضاف على Railway، ٢٠٢٦.",
    english:
      "Staff manage playback on the venue screen. Guests can listen on their phones. The studio is for licensed audio uploads, and the interface supports Arabic and English.",
    details:
      "يدير الموظفون التشغيل من شاشة المطعم، ويستطيع الضيوف الاستماع عبر هواتفهم. تتيح واجهة الاستوديو رفع الصوتيات المرخّصة، وتدعم الواجهة العربية والإنجليزية.",
  },
};
export function projectPaths() {
  return selected.map((item, index) => ({ params: { id: item.id }, props: { index } }));
}
